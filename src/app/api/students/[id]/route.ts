// Next Imports
import { NextResponse } from 'next/server';

import { getServerSession } from 'next-auth';

import { authOptions } from '@/libs/auth';

import prisma from '@/libs/prisma';
import { isTrainingPartner, sessionHasAnyPermission, sessionHasPermission } from '@/libs/permissions';
import { decrypt, encrypt } from '@/utils/encryption';

// export async function GET() {


export async function GET(
  req: Request,
  context: { params: { id: number } }
) {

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

  const id = Number(context.params.id);

  const students = await prisma.students.findFirst({
    omit:{
      password: true
    },
    where: {
      id: id,
      agency_id: agencyId,
      ...(isTrainingCenter ? { batch: { training_centre_id: userId } } : {}),
      ...(isTP ? { batch: { training_partner_id: userId } } : {})
    }
  })

  if (!students) {
    return NextResponse.json({ message: 'Student not found!' }, { status: 404 })
  }

  const studentsWithFormattedAadhaar = {
    ...students,
    aadhaar_no: students?.aadhaar_no ? decrypt(students.aadhaar_no) : null
  };

  // console.log(qualificationPacks);

  return NextResponse.json(studentsWithFormattedAadhaar);
}


export async function POST(
  req: Request,
  context: { params: { id: number } }
) {

  const data = await req.json();

  const session = await getServerSession(authOptions);

  if (!session?.user?.id) {
    return NextResponse.json({ message: 'Unauthorized' }, { status: 401 })
  }

  const agencyId = Number(session.user.agency_id);
  const userId = Number(session.user.id);
  const isTrainingCenter = session.user.user_type === 'TC';
  const id = Number(context.params.id);

  if (isTrainingPartner(session.user)) {
    return NextResponse.json({ message: 'Training partners cannot update candidates.' }, { status: 403 })
  }

  if (isTrainingCenter && !(await sessionHasPermission(session, 'batch'))) {
    return NextResponse.json({ message: 'Forbidden' }, { status: 403 })
  }

  const studentExist = await prisma.students.findFirst({
    where:{
      id: id,
      agency_id: agencyId,
      ...(isTrainingCenter ? { created_by: userId, batch: { training_centre_id: userId } } : {})
    },
    select: {
      id: true,
      candidate_name: true
    }

  })

  if(studentExist){
    const result = await prisma.students.update({
      where: {
        id: id
      },
      data: {
        candidate_name: data.candidateName,
        mobile_no: data.mobileNo.toString(),
        date_of_birth: data.dob,
        gender: data.gender,
        category: data.category,
        father_name: data.fatherName,
        mother_name: data.motherName,
        state: data.state,
        city: data.city,
        address: data.address,
        aadhaar_no: data.aadhaarNo ? encrypt(data.aadhaarNo) : null
      }
    })

    if(result){
      return NextResponse.json({message: 'Students updated successfully!'})
    }else{
      return NextResponse.json({message: 'Students not updated!'}, {status: 500})
    }
  }else{
    return NextResponse.json({message: 'Students not found!'}, {status: 404})
  }

  // const mappedData = await Promise.all(data.map(async (item: any) => ({
  //   batch_id: Number(item.batchId),
  //   candidate_id: item.CandidateId.toString(),
  //   user_name: item.CandidateId.toString(),
  //   candidate_name: item.CandidateName.toString(),
  //   gender: item.Gender.toLowerCase(),
  //   category: item.Category,
  //   date_of_birth: new Date(item.DOB.split('.').reverse().join('-')),
  //   father_name: item.FatherName,
  //   mother_name: item.MotherName,
  //   address: item.Address,
  //   city: item.City,
  //   state: item.State,
  //   mobile_no: item.MobileNo.toString(),
  //   agency_id: agencyId,
  //   created_by: createdBy
  // })));

  // console.log("data", data);

  // const datas = mappedData;
  // console.log("mapped data", datas);






}
