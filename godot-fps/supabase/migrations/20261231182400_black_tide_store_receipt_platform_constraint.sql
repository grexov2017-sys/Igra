ALTER TABLE public.black_tide_store_receipts
  DROP CONSTRAINT IF EXISTS black_tide_store_receipts_platform_check;

ALTER TABLE public.black_tide_store_receipts
  ADD CONSTRAINT black_tide_store_receipts_platform_check
  CHECK (platform IN ('RuStore','Google Play','AppGallery','Huawei AppGallery','Galaxy Store','Samsung Galaxy Store'));
