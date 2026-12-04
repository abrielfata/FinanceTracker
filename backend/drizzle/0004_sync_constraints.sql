ALTER TABLE "transaksi" ADD COLUMN IF NOT EXISTS "is_budgeted" boolean DEFAULT true NOT NULL;--> statement-breakpoint
ALTER TABLE "transaksi" DROP CONSTRAINT IF EXISTS "transaksi_tagihan_bulan_id_fkey";--> statement-breakpoint
DO $$ BEGIN
 ALTER TABLE "tagihan_bulan" ADD CONSTRAINT "tagihan_bulan_tagihan_id_bulan_tahun_unique" UNIQUE("tagihan_id","bulan","tahun");
EXCEPTION
 WHEN duplicate_object OR duplicate_table THEN null;
END $$;
