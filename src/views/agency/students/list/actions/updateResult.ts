"use server"

import { getServerSession } from "next-auth";

import updateCandidateResultStatus from "@/libs/UpdateCandidateResultStatus";
import { authOptions } from "@/libs/auth";
import prisma from "@/libs/prisma";

export async function handleUpdateResult(studentId: number) {

  try {

    const session = await getServerSession(authOptions);

    if (!session?.user?.id) {
      throw new Error("Unauthorized");
    }

    const agencyId = Number(session.user.agency_id);
    const userId = Number(session.user.id);
    const isTrainingCenter = session.user.user_type === 'TC';

    const student = await prisma.students.findFirst({
      where: {
        id: studentId,
        agency_id: agencyId,
        ...(isTrainingCenter ? { created_by: userId, batch: { training_centre_id: userId } } : {})
      },
      select: { id: true }
    });

    if (!student) {
      throw new Error("Student not found");
    }

    const result = await updateCandidateResultStatus(studentId);

    console.log("Updated Result:", result);

    return result;

  } catch (error) {
    console.error(error);
  }
}
