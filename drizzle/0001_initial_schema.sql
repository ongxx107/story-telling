CREATE TABLE "app_meta" (
	"key" text PRIMARY KEY NOT NULL,
	"value" jsonb NOT NULL
);
--> statement-breakpoint
CREATE TABLE "auth_sessions" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"token_hash" text NOT NULL,
	"caregiver_id" uuid NOT NULL,
	"expires_at" timestamp with time zone NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "auth_sessions_token_hash_unique" UNIQUE("token_hash")
);
--> statement-breakpoint
CREATE TABLE "caregivers" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"email" text NOT NULL,
	"password_hash" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "caregivers_email_unique" UNIQUE("email")
);
--> statement-breakpoint
CREATE TABLE "child_profiles" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"caregiver_id" uuid NOT NULL,
	"nickname" text NOT NULL,
	"avatar" text DEFAULT 'fox' NOT NULL,
	"age_band" text NOT NULL,
	"story_language" text DEFAULT 'en' NOT NULL,
	"session_minutes" integer DEFAULT 10 NOT NULL,
	"daily_minutes" integer DEFAULT 20 NOT NULL,
	"narration_enabled" boolean DEFAULT true NOT NULL,
	"voice_input_enabled" boolean DEFAULT false NOT NULL,
	"continuity_enabled" boolean DEFAULT false NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "intent_examples" (
	"id" serial PRIMARY KEY NOT NULL,
	"scope" text NOT NULL,
	"intent_key" text NOT NULL,
	"lang" text NOT NULL,
	"text" text NOT NULL,
	"embedding" vector(384) NOT NULL
);
--> statement-breakpoint
CREATE TABLE "kg_docs" (
	"id" serial PRIMARY KEY NOT NULL,
	"node_id" text NOT NULL,
	"lang" text NOT NULL,
	"text" text NOT NULL,
	"embedding" vector(384) NOT NULL,
	"tsv" "tsvector" GENERATED ALWAYS AS (CASE WHEN "kg_docs"."lang" = 'de' THEN to_tsvector('german', "kg_docs"."text") ELSE to_tsvector('english', "kg_docs"."text") END) STORED
);
--> statement-breakpoint
CREATE TABLE "kg_edges" (
	"id" serial PRIMARY KEY NOT NULL,
	"source_id" text NOT NULL,
	"target_id" text NOT NULL,
	"type" text NOT NULL,
	"weight" real DEFAULT 1 NOT NULL,
	"props" jsonb DEFAULT '{}'::jsonb NOT NULL
);
--> statement-breakpoint
CREATE TABLE "kg_nodes" (
	"id" text PRIMARY KEY NOT NULL,
	"type" text NOT NULL,
	"label" jsonb NOT NULL,
	"description" jsonb NOT NULL,
	"props" jsonb DEFAULT '{}'::jsonb NOT NULL
);
--> statement-breakpoint
CREATE TABLE "play_sessions" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"child_id" uuid NOT NULL,
	"story_id" text NOT NULL,
	"story_version" integer NOT NULL,
	"lang" text NOT NULL,
	"status" text DEFAULT 'active' NOT NULL,
	"state" jsonb NOT NULL,
	"started_at" timestamp with time zone DEFAULT now() NOT NULL,
	"last_activity_at" timestamp with time zone DEFAULT now() NOT NULL,
	"ended_at" timestamp with time zone
);
--> statement-breakpoint
CREATE TABLE "session_events" (
	"id" bigserial PRIMARY KEY NOT NULL,
	"session_id" uuid NOT NULL,
	"scene_key" text NOT NULL,
	"skill_tag" text,
	"response_category" text NOT NULL,
	"input_mode" text NOT NULL,
	"matched_by" text NOT NULL,
	"raw_audio_stored" boolean DEFAULT false NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "session_events_no_raw_audio" CHECK ("session_events"."raw_audio_stored" = false)
);
--> statement-breakpoint
CREATE TABLE "stories" (
	"id" text PRIMARY KEY NOT NULL,
	"version" integer NOT NULL,
	"title" jsonb NOT NULL,
	"summary" jsonb NOT NULL,
	"age_bands" text[] NOT NULL,
	"est_minutes" integer NOT NULL,
	"content_hash" text NOT NULL
);
--> statement-breakpoint
CREATE TABLE "story_memories" (
	"child_id" uuid NOT NULL,
	"story_id" text NOT NULL,
	"flag" text NOT NULL,
	"value" text NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "story_memories_child_id_story_id_flag_pk" PRIMARY KEY("child_id","story_id","flag")
);
--> statement-breakpoint
ALTER TABLE "auth_sessions" ADD CONSTRAINT "auth_sessions_caregiver_id_caregivers_id_fk" FOREIGN KEY ("caregiver_id") REFERENCES "public"."caregivers"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "child_profiles" ADD CONSTRAINT "child_profiles_caregiver_id_caregivers_id_fk" FOREIGN KEY ("caregiver_id") REFERENCES "public"."caregivers"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "kg_docs" ADD CONSTRAINT "kg_docs_node_id_kg_nodes_id_fk" FOREIGN KEY ("node_id") REFERENCES "public"."kg_nodes"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "kg_edges" ADD CONSTRAINT "kg_edges_source_id_kg_nodes_id_fk" FOREIGN KEY ("source_id") REFERENCES "public"."kg_nodes"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "kg_edges" ADD CONSTRAINT "kg_edges_target_id_kg_nodes_id_fk" FOREIGN KEY ("target_id") REFERENCES "public"."kg_nodes"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "play_sessions" ADD CONSTRAINT "play_sessions_child_id_child_profiles_id_fk" FOREIGN KEY ("child_id") REFERENCES "public"."child_profiles"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "play_sessions" ADD CONSTRAINT "play_sessions_story_id_stories_id_fk" FOREIGN KEY ("story_id") REFERENCES "public"."stories"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "session_events" ADD CONSTRAINT "session_events_session_id_play_sessions_id_fk" FOREIGN KEY ("session_id") REFERENCES "public"."play_sessions"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "story_memories" ADD CONSTRAINT "story_memories_child_id_child_profiles_id_fk" FOREIGN KEY ("child_id") REFERENCES "public"."child_profiles"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "auth_sessions_caregiver_idx" ON "auth_sessions" USING btree ("caregiver_id");--> statement-breakpoint
CREATE INDEX "child_profiles_caregiver_idx" ON "child_profiles" USING btree ("caregiver_id");--> statement-breakpoint
CREATE INDEX "intent_examples_scope_lang_idx" ON "intent_examples" USING btree ("scope","lang");--> statement-breakpoint
CREATE UNIQUE INDEX "kg_docs_node_lang_idx" ON "kg_docs" USING btree ("node_id","lang");--> statement-breakpoint
CREATE INDEX "kg_docs_embedding_idx" ON "kg_docs" USING hnsw ("embedding" vector_cosine_ops);--> statement-breakpoint
CREATE INDEX "kg_docs_tsv_idx" ON "kg_docs" USING gin ("tsv");--> statement-breakpoint
CREATE UNIQUE INDEX "kg_edges_unique_idx" ON "kg_edges" USING btree ("source_id","target_id","type");--> statement-breakpoint
CREATE INDEX "kg_edges_source_idx" ON "kg_edges" USING btree ("source_id");--> statement-breakpoint
CREATE INDEX "kg_edges_target_idx" ON "kg_edges" USING btree ("target_id");--> statement-breakpoint
CREATE INDEX "kg_nodes_type_idx" ON "kg_nodes" USING btree ("type");--> statement-breakpoint
CREATE INDEX "play_sessions_child_started_idx" ON "play_sessions" USING btree ("child_id","started_at");--> statement-breakpoint
CREATE INDEX "session_events_session_idx" ON "session_events" USING btree ("session_id");