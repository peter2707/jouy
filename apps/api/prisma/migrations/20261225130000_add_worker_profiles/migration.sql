-- CreateTable
CREATE TABLE "worker_profiles" (
    "user_id" UUID NOT NULL,
    "skills" TEXT[],
    "bio" TEXT NOT NULL,
    "service_location" geography(Point, 4326) NOT NULL,
    "service_radius_km" INTEGER NOT NULL,

    CONSTRAINT "worker_profiles_pkey" PRIMARY KEY ("user_id"),
    -- Added by hand: the database refuses a bad radius even if the API has a bug.
    CONSTRAINT "worker_profiles_radius_check" CHECK ("service_radius_km" BETWEEN 1 AND 50)
);

-- AddForeignKey
ALTER TABLE "worker_profiles" ADD CONSTRAINT "worker_profiles_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
