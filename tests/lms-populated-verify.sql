DO $$ BEGIN
 IF (SELECT count(*) FROM siliquanta.batches WHERE title='LMS migration baseline' AND published)<>1 OR (SELECT count(*) FROM siliquanta.leads WHERE email='migration-baseline@example.invalid')<>1 OR (SELECT count(*) FROM siliquanta.blog_posts WHERE slug='migration-baseline' AND status='published')<>1 THEN RAISE EXCEPTION 'Populated baseline changed during migration'; END IF;
END $$;
DELETE FROM siliquanta.batches WHERE title='LMS migration baseline';
DELETE FROM siliquanta.leads WHERE email='migration-baseline@example.invalid';
DELETE FROM siliquanta.blog_posts WHERE slug='migration-baseline';
