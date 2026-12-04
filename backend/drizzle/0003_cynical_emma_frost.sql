CREATE INDEX IF NOT EXISTS "saving_goals_user_idx" ON "saving_goals" USING btree ("user_id");--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "tagihan_user_idx" ON "tagihan" USING btree ("user_id");--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "tagihan_bulan_user_period_idx" ON "tagihan_bulan" USING btree ("user_id","bulan","tahun");--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "transaksi_tagihan_bulan_idx" ON "transaksi" USING btree ("tagihan_bulan_id");