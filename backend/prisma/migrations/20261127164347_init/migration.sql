-- CreateEnum
CREATE TYPE "Role" AS ENUM ('admin', 'manager');

-- CreateTable
CREATE TABLE "users" (
    "id" UUID NOT NULL,
    "username" VARCHAR(255) NOT NULL,
    "password" VARCHAR(255) NOT NULL,
    "role" "Role" NOT NULL DEFAULT 'manager',
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "users_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "categories" (
    "category_code" VARCHAR(32) NOT NULL,

    CONSTRAINT "categories_pkey" PRIMARY KEY ("category_code")
);

-- CreateTable
CREATE TABLE "sub_categories" (
    "category_code" VARCHAR(32) NOT NULL,
    "sub_category_code" VARCHAR(32) NOT NULL,

    CONSTRAINT "sub_categories_pkey" PRIMARY KEY ("category_code","sub_category_code")
);

-- CreateTable
CREATE TABLE "products" (
    "id" UUID NOT NULL,
    "upc_code" BIGINT NOT NULL,
    "upc_description" TEXT NOT NULL,
    "category_code" VARCHAR(32) NOT NULL,
    "sub_category_code" VARCHAR(32) NOT NULL,
    "date_added" TIMESTAMPTZ(3) NOT NULL,
    "updated_date" TIMESTAMPTZ(3) NOT NULL,
    "added_by" VARCHAR(255) NOT NULL,
    "modified_by" VARCHAR(255) NOT NULL,

    CONSTRAINT "products_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "users_username_key" ON "users"("username");

-- CreateIndex
CREATE UNIQUE INDEX "products_upc_code_key" ON "products"("upc_code");

-- CreateIndex
CREATE INDEX "products_category_code_sub_category_code_idx" ON "products"("category_code", "sub_category_code");

-- AddForeignKey
ALTER TABLE "sub_categories" ADD CONSTRAINT "sub_categories_category_code_fkey" FOREIGN KEY ("category_code") REFERENCES "categories"("category_code") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "products" ADD CONSTRAINT "products_category_code_sub_category_code_fkey" FOREIGN KEY ("category_code", "sub_category_code") REFERENCES "sub_categories"("category_code", "sub_category_code") ON DELETE RESTRICT ON UPDATE CASCADE;
