// Seed: first organization + OWNER user for local development ONLY.
// Usage: npm run seed   (reads .env via Prisma client)
// NOTE: integration tests create their own data and never depend on this script.
import { PrismaClient } from "@prisma/client";
import { hash } from "@node-rs/argon2";

const db = new PrismaClient();

const MOBILE = process.argv[2] ?? "09120000000";
const PASSWORD = process.argv[3] ?? "Dev!Passw0rd";

async function main() {
  const org = await db.organizations.upsert({
    where: { slug: "demo" },
    update: {},
    create: { name: "شرکت حمل‌ونقل نمونه", slug: "demo" },
  });

  await db.organization_settings.upsert({
    where: { organizationId: org.id },
    update: {},
    create: { organizationId: org.id },
  });

  const passwordHash = await hash(PASSWORD, {
    memoryCost: 19456,
    timeCost: 2,
    parallelism: 1,
  });

  const existing = await db.users.findFirst({
    where: { organizationId: org.id, mobile: MOBILE },
  });

  if (existing) {
    await db.users.update({
      where: { id: existing.id },
      data: { passwordHash, role: "OWNER", status: "ACTIVE" },
    });
    console.log(`OWNER password reset for ${MOBILE} (org: ${org.slug})`);
  } else {
    await db.users.create({
      data: {
        organizationId: org.id,
        fullName: "مدیر نمونه",
        mobile: MOBILE,
        passwordHash,
        role: "OWNER",
      },
    });
    console.log(`OWNER created: ${MOBILE} / (org: ${org.slug}) — password set from argv`);
  }
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => db.$disconnect());
