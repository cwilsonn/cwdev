ALTER TABLE "permission" RENAME COLUMN "domain" TO "entity";--> statement-breakpoint
ALTER TABLE "permission" RENAME COLUMN "operation" TO "action";--> statement-breakpoint
ALTER TABLE "permission" DROP CONSTRAINT "permission_role_domain_operation_unique";--> statement-breakpoint
ALTER TABLE "permission" ADD CONSTRAINT "permission_role_entity_action_unique" UNIQUE("roleId","entity","action");