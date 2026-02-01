ALTER TABLE "users" ADD COLUMN "friend_code" varchar(10) NOT NULL;--> statement-breakpoint
ALTER TABLE "users" ADD CONSTRAINT "users_friend_code_unique" UNIQUE("friend_code");