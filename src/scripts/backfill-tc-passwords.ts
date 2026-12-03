import { PrismaClient } from '@prisma/client'
import { hash } from 'bcrypt'

const prisma = new PrismaClient()

const main = async () => {
  const trainingCenters = await prisma.users.findMany({
    where: {
      user_type: 'TC'
    },
    select: {
      id: true,
      user_name: true,
      password: true
    }
  })

  let updated = 0
  let skipped = 0

  for (const trainingCenter of trainingCenters) {
    if (trainingCenter.password || !trainingCenter.user_name) {
      skipped++
      continue
    }

    await prisma.users.update({
      where: { id: trainingCenter.id },
      data: { password: await hash(trainingCenter.user_name, 10) }
    })

    updated++
  }

  console.log(`TC password backfill complete. Updated: ${updated}. Skipped: ${skipped}.`)
}

main()
  .catch(error => {
    console.error('TC password backfill failed.', error)
    process.exitCode = 1
  })
  .finally(async () => {
    await prisma.$disconnect()
  })
