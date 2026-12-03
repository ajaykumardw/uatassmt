// Next Imports
import { NextResponse } from 'next/server';

import { getServerSession } from 'next-auth';

import { hash } from 'bcrypt';

import { authOptions } from '@/libs/auth';

import prisma from '@/libs/prisma';
import { isTrainingPartner, sessionHasAnyPermission, sessionHasPermission } from '@/libs/permissions';
import { decrypt, encrypt, maskAadhaar } from '@/utils/encryption';
import { isValidAadhaar } from '@/libs/aadhaar';

export async function GET(req: Request) {

  const url = new URL(await req.url);
  const searchBy = url.searchParams.get('searchBy');
  const searchValue = url.searchParams.get('searchValue');
  const batchId = url.searchParams.get('batchId') ? Number(url.searchParams.get('batchId')) : null;

  const session = await getServerSession(authOptions);

  if (!session?.user?.id) {
    return NextResponse.json({ message: 'Unauthorized' }, { status: 401 })
  }

  const agencyId = Number(session.user.agency_id);
  const userId = Number(session.user.id);
  const isTrainingCenter = session.user.user_type === 'TC';
  const isTP = isTrainingPartner(session.user);

  if ((isTrainingCenter || isTP) && !(await sessionHasAnyPermission(session, ['batch', 'report']))) {
    return NextResponse.json({ message: 'Forbidden' }, { status: 403 })
  }

  const whereCondition: any = {
    agency_id: agencyId,
    ...(isTrainingCenter ? { batch: { training_centre_id: userId } } : {}),
    ...(isTP ? { batch: { training_partner_id: userId } } : {}),
    ...(batchId ? { batch_id: batchId } : {}),
    ...(searchBy === 'candidate_id' ? { candidate_id: searchValue?.toString() } : (searchBy === 'phone_number' ? { mobile_no: searchValue?.toString()} : {})),
  };

  const students = await prisma.students.findMany({
    omit: {
      password: true
    },
    where: whereCondition
  })

  const studentsWithFormattedAadhaar = students.map(student =>  {
    return {
      ...student,
      aadhaar_no: student.aadhaar_no ? maskAadhaar(decrypt(student.aadhaar_no)) : null
    };
  });

  return NextResponse.json(studentsWithFormattedAadhaar);
}

export async function POST(req: Request) {

  const data: any[] = await req.json();

  const session = await getServerSession(authOptions);

  if (!session?.user?.id) {
    return NextResponse.json({ message: 'Unauthorized' }, { status: 401 })
  }

  const createdBy = Number(session.user.id);
  const agencyId = Number(session.user.agency_id);
  const isTrainingCenter = session.user.user_type === 'TC';

  if (isTrainingPartner(session.user)) {
    return NextResponse.json({ message: 'Training partners cannot upload candidates.' }, { status: 403 })
  }

  if (isTrainingCenter && !(await sessionHasPermission(session, 'batch'))) {
    return NextResponse.json({ message: 'Forbidden' }, { status: 403 })
  }

  const batchIds = [...new Set(data.map((item: any) => Number(item.batchId)))]

  if (batchIds.some(batchId => !batchId)) {
    return NextResponse.json({ message: 'A valid batch is required for every candidate.' }, { status: 400 })
  }

  const accessibleBatches = await prisma.batches.count({
    where: {
      id: { in: batchIds },
      agency_id: agencyId,
      ...(isTrainingCenter ? { training_centre_id: createdBy } : {})
    }
  })

  if (accessibleBatches !== batchIds.length) {
    return NextResponse.json({ message: 'You can upload candidates only to your own batches.' }, { status: 403 })
  }

  const mappedData = await Promise.all(data.map(async (item: any) => ({
    batch_id: Number(item.batchId),
    candidate_id: item.CandidateId.toString().trim(),
    user_name: item.CandidateId.toString().trim(),
    password: await hash(item.Password.toString().trim(), 8),
    candidate_name: item.CandidateName.toString().trim(),
    gender: item.Gender && item.Gender.toLowerCase(),
    category: item.Category.trim(),
    date_of_birth: item.DOB && new Date(item.DOB.split('.').reverse().join('-')),
    father_name: item.FatherName.toString().trim(),
    mother_name: item.MotherName.toString().trim(),
    address: item.Address.toString().trim(),
    city: item.City.toString().trim(),
    state: item.State.toString().trim(),
    mobile_no: item.MobileNo && item.MobileNo.toString().trim(),
    agency_id: agencyId,
    created_by: createdBy,
    aadhaar_no: item.AadhaarNo && isValidAadhaar(item.AadhaarNo.toString().trim()) ? encrypt(item.AadhaarNo.toString().trim()) : null
  })));

  const result = await prisma.students.createMany({
    data: mappedData
  })

  if(result){
    return NextResponse.json({message: 'Students uploaded successfully!'})
  }else{
    return NextResponse.json({message: 'Students not uploaded!'}, {status: 500})
  }


}
