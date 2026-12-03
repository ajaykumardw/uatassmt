import fs from "fs";
import fsp from "fs/promises";
import path from 'path';
import { randomUUID } from "crypto";

import { pipeline } from "stream/promises";

// Next Imports
import { NextResponse } from 'next/server'

// Third-party Imports
import { hash } from "bcrypt";

// Data Imports
import { getServerSession } from 'next-auth';

import type { Prisma } from '@prisma/client'

import prisma from '@/libs/prisma';

import { authOptions } from '@/libs/auth';
import { storageFolders } from "@/configs/customDataConfig";

const normalizeEmail = (value: unknown) => String(value || '').trim().toLowerCase()
const normalizeId = (value: unknown) => String(value || '').trim()

const getTCAccessWhere = (id: number, userId: number): Prisma.usersWhereInput => ({
  id,
  user_type: 'TC',
  OR: [
    { id: userId },
    { tp_id: userId },
    { created_by: userId }
  ]
})

export async function GET(
  req: Request,
  context: { params: { id: number } }
) {

  const session = await getServerSession(authOptions);

  if (!session?.user?.id) {
    return NextResponse.json({ message: 'Unauthorized' }, { status: 401 })
  }

  const userId = Number(session.user.id)
  const id = Number(context.params.id);

  const trainingCenter = await prisma.users.findFirst({
    where: getTCAccessWhere(id, userId)
  })

  if (!trainingCenter) {
    return NextResponse.json({ message: 'Training Center not found.' }, { status: 404 })
  }

  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  const { password: _password, ...safeTrainingCenter } = trainingCenter

  return NextResponse.json(safeTrainingCenter);
}

export async function POST(req: Request, context: { params: { id: number } }) {

  const session = await getServerSession(authOptions)

  if (!session?.user?.id) {
    return NextResponse.json({ success: false, message: "Unauthorized" }, { status: 401 })
  }

  const formData = await req.formData();

  const { tcId, tcName, email, status, firstName, lastName, phoneNumber, state, city, address, pinCode, signImage, password, confirmPassword } = Object.fromEntries(formData.entries());

  const userId = Number(session.user.id)

  const id = Number(context.params.id);

  const userExist = await prisma.users.findFirst({
    where: getTCAccessWhere(id, userId)
  })

  if (!userExist) {
    return NextResponse.json({ success: false, message: "Training Center not found." }, { status: 404 })
  }

  const userName = normalizeId(tcId)
  const normalizedEmail = normalizeEmail(email)

  if (!userName || !normalizedEmail) {
    return NextResponse.json({ success: false, message: "TC ID and email are required." }, { status: 400 })
  }

  let passwordHash: string | undefined

  if (password) {
    if (String(password).length < 6 || String(password).length > 72) {
      return NextResponse.json({ success: false, message: "Password must be between 6 and 72 characters." }, { status: 400 })
    }

    if (String(password) !== String(confirmPassword || '')) {
      return NextResponse.json({ success: false, message: "Password and confirm password do not match." }, { status: 400 })
    }

    passwordHash = await hash(String(password), 10)
  }

  const duplicateUser = await prisma.users.findFirst({
    where: {
      id: { not: id },
      OR: [
        { user_name: userName },
        { email: normalizedEmail }
      ]
    },
    select: { id: true, user_name: true, email: true }
  })

  if (duplicateUser) {
    const message = duplicateUser.user_name === userName ? "TC ID already exists." : "Email already exists."

    return NextResponse.json({ success: false, message }, { status: 409 })
  }

  let filename = '';

  if (signImage) {

    const file = signImage as File;
    const ext = file.name.split(".").pop();

    filename = `${randomUUID()}.${ext}`;

  }

  const result = await prisma.users.update({
    where: {
      id: id
    },
    data: {
      user_name: userName,
      company_name: tcName?.toString(),
      email: normalizedEmail,
      first_name: firstName?.toString(),
      last_name: lastName?.toString(),
      mobile_no: phoneNumber?.toString(),
      state_id: Number(state),
      city_id: Number(city),
      pin_code: pinCode?.toString(),
      address: address?.toString(),
      status: Number(status),
      ...(passwordHash ? { password: passwordHash } : {}),
      sign_image: filename ? filename : userExist?.sign_image
    }
  })

  if(result){

    if(filename){

      const file = signImage as File;

      const uploadDir = path.join(process.cwd(), storageFolders.storage, storageFolders.uploads, storageFolders.agency, storageFolders.users, result.id.toString(), 'sign');

      await fsp.mkdir(uploadDir, { recursive: true });

      const filePath = path.join(uploadDir, filename);

      await pipeline(file.stream() as any, fs.createWriteStream(filePath));
    }

    return NextResponse.json({ success: true, message: "Training Center updated successfully." })
  }

  return NextResponse.json({ success: false, message: "Training Center not updated." }, { status: 500 })
}
