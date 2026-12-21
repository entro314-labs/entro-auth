---
"entro-auth": patch
"@entro-auth/core": patch
---

On SQL Server, `migrate` and `generate` now create string columns as `nvarchar`, so names, emails and other text keep characters outside the database's code page; before, `varchar` columns under the default collation stored Greek, Cyrillic, CJK and emoji as `?`. Strings that are unique, sortable or indexed become `nvarchar(255)` (an indexed column such as `verification.identifier` was `varchar(8000)` and is now bounded to 255 characters, as on MySQL), other text, JSON, arrays and enum fields become `nvarchar(max)`, and ids stay `varchar(36)`. Existing columns are left as they are and the schema check accepts them; text already stored as `?` cannot be recovered. To store Unicode in an existing database, convert its columns as the [SQL Server adapter page](https://entroauth.com/docs/adapters/mssql#databases-created-by-earlier-versions) describes.
