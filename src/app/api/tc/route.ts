// Next Imports
import { NextResponse } from 'next/server'

import { hash } from 'bcrypt'

// Data Imports
import { getServerSession } from 'next-auth';

import prisma from '@/libs/prisma';

import { authOptions } from '@/libs/auth';

const normalizeEmail = (value: unknown) => String(value || '').trim().toLowerCase()
const normalizeId = (value: unknown) => String(value || '').trim()

export async function GET(req: Request) {

  const url = new URL(await req.url);
  const id = url.searchParams.get('tpId');
  const session = await getServerSession(authOptions);

  if (!session?.user?.id) {
    return NextResponse.json({ message: 'Unauthorized' }, { status: 401 })
  }

  const createdBy = Number(session.user.id)
  const agencyId = Number(session.user.agency_id)
  const isTrainingPartner = session.user.user_type === 'U' && Number(session.user.role_id) === 2
  const isTrainingCenter = session.user.user_type === 'TC'

  const tpId = isTrainingPartner ? createdBy : Number(id) || createdBy

  const trainingCenters = await prisma.users.findMany({
    where: {
      ...(isTrainingCenter ? { id: createdBy } : { tp_id: tpId }),
      master_id: agencyId,
      user_type: "TC"
    },
    orderBy:{
      company_name: "asc"
    }
  });

  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  return NextResponse.json(trainingCenters.map(({ password: _password, ...tc }) => tc));
}



export async function POST(req: Request) {

  const session = await getServerSession(authOptions)

  if (!session?.user?.id) {
    return NextResponse.json({ success: false, message: "Unauthorized" }, { status: 401 })
  }

  if (session.user.user_type === 'TC') {
    return NextResponse.json({ success: false, message: "Forbidden" }, { status: 403 })
  }

  try {

    const { tpId, tcId, tcName, email, status, firstName, lastName, phoneNumber, state, city, address, pinCode, password, confirmPassword } = await req.json()

    const userType = 'TC'
    const agencyId = Number(session?.user?.agency_id)
    const createdBy = Number(session?.user?.id)
    const isTrainingPartner = session.user.user_type === 'U' && Number(session.user.role_id) === 2

    const userName = normalizeId(tcId)
    const normalizedEmail = normalizeEmail(email)

    if (!userName) {
      return NextResponse.json({ success: false, message: "TC ID is required." }, { status: 400 })
    }

    if (!normalizedEmail) {
      return NextResponse.json({ success: false, message: "Email is required." }, { status: 400 })
    }

    if (!password) {
      return NextResponse.json({ success: false, message: "Password is required." }, { status: 400 })
    }

    if (String(password).length < 6 || String(password).length > 72) {
      return NextResponse.json({ success: false, message: "Password must be between 6 and 72 characters." }, { status: 400 })
    }

    if (String(password) !== String(confirmPassword || '')) {
      return NextResponse.json({ success: false, message: "Password and confirm password do not match." }, { status: 400 })
    }

    const existingUser = await prisma.users.findFirst({
      where: {
        OR: [
          { user_name: userName },
          { email: normalizedEmail }
        ]
      },
      select: { id: true, user_name: true, email: true }
    })

    if (existingUser) {
      const message = existingUser.user_name === userName ? "TC ID already exists." : "Email already exists."

      return NextResponse.json({ success: false, message }, { status: 409 })
    }

    const hashPassword = await hash(String(password), 10)

    const result = await prisma.users.create({
      data: {
        tp_id: isTrainingPartner ? createdBy : Number(tpId) || createdBy,
        user_name: userName,
        password: hashPassword,
        company_name: tcName,
        email: normalizedEmail,
        user_type: userType,
        first_name: firstName,
        last_name: lastName,
        mobile_no: phoneNumber,
        is_master: false,
        master_id: agencyId,
        state_id: Number(state),
        city_id: Number(city),
        pin_code: pinCode?.toString(),
        address: address?.toString(),
        status: Number(status),
        created_by: createdBy
      }
    })

    if(result){
      return NextResponse.json({ success: true, message: "Training Center created successfully." })
    }

    return NextResponse.json({ success: false, message: "Training Center not created." }, { status: 500 })
  } catch (error) {
    return NextResponse.json({ success: false, message: "Training Center not created." }, { status: 500 })
  }
}
