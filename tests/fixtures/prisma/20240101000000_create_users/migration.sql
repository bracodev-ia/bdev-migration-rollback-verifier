-- CreateTable
CREATE TABLE "users" (
    "id" SERIAL NOT NULL,
    "email" character varying(255) NOT NULL,
    "org_id" INTEGER NOT NULL,
    CONSTRAINT "PK_users" PRIMARY KEY ("id"),
    CONSTRAINT "users_org_id_fkey" FOREIGN KEY ("org_id") REFERENCES "organizations"("id")
);

-- CreateIndex
CREATE INDEX "IDX_users_email" ON "users"("email");
