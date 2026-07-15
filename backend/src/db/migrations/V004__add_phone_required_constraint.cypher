CREATE CONSTRAINT user_phone_required FOR (u:User) REQUIRE u.phone IS NOT NULL;
