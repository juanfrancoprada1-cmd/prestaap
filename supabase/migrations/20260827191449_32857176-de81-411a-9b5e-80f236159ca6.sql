CREATE POLICY "group avatars read" ON storage.objects FOR SELECT TO authenticated
  USING (bucket_id = 'group-avatars');
CREATE POLICY "group avatars insert own folder" ON storage.objects FOR INSERT TO authenticated
  WITH CHECK (bucket_id = 'group-avatars' AND (storage.foldername(name))[1] = auth.uid()::text);
CREATE POLICY "group avatars update own folder" ON storage.objects FOR UPDATE TO authenticated
  USING (bucket_id = 'group-avatars' AND (storage.foldername(name))[1] = auth.uid()::text)
  WITH CHECK (bucket_id = 'group-avatars' AND (storage.foldername(name))[1] = auth.uid()::text);
CREATE POLICY "group avatars delete own folder" ON storage.objects FOR DELETE TO authenticated
  USING (bucket_id = 'group-avatars' AND (storage.foldername(name))[1] = auth.uid()::text);