# Blog management

Apply db/004_blogs.sql after earlier migrations. Authorized administrators open /admin/blogs, create drafts and publish or archive articles. Published articles appear on /blogs and the sitemap. Slugs remain stable after creation. The editor supports plain text, headings and bullet lines; cover art is selected from existing illustrations. No sample articles are published. Real admin sign-in and save/publish require a configured Clerk instance, allowlist and database. Test on a protected environment before enabling production writes.
