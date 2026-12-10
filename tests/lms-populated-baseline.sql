-- CI disposable database only, run before LMS migrations.
INSERT INTO siliquanta.batches(course_slug,title,starts_on,published) VALUES('physical-design','LMS migration baseline',current_date,true);
INSERT INTO siliquanta.leads(kind,name,email) VALUES('contact','Migration baseline','migration-baseline@example.invalid');
INSERT INTO siliquanta.blog_posts(slug,title,excerpt,body,category,cover,status,published_at) VALUES('migration-baseline','Migration baseline','Preserve existing public content','This populated migration rehearsal preserves the original record.','VLSI fundamentals','physical-design','published',now());
