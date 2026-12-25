# Entro Auth CLI

Entro Auth comes with a built-in CLI to help you manage the database schema
needed for both core functionality and plugins, and to create an initial admin user
for projects using the Admin plugin.

### **Init**

The CLI includes an `init` command to add Entro Auth to your project.

```bash title="terminal"
npx @entro-auth/cli@latest init
```

### **Generate**

The `generate` command creates the schema required by Entro Auth.
If you’re using a database adapter like Drizzle, this command will
generate the right schema for your ORM.
If you’re using the built-in Kysely adapter, it will generate an SQL file you
can run directly on your database.

```bash title="terminal"
npx @entro-auth/cli@latest generate
```

### **Migrate**

The `migrate` command applies the Entro Auth schema directly to your database.
This is available if you’re using the built-in Kysely adapter.
For other adapters, you’ll need to apply the schema using your ORM’s migration
tool.

```bash title="terminal"
npx @entro-auth/cli@latest migrate
```

### **Create Admin**

Create the first admin user for an app using the Admin plugin. The command
uses your Entro Auth config and prompts before creating an admin when users
already exist. The created admin email is marked as verified by default.

```bash title="terminal"
npx @entro-auth/cli@latest create-admin --email admin@example.com --name "Admin" --role admin
```

### **Secret**

The CLI also provides a way to generate a secret key for your Entro Auth
instance.

```bash title="terminal"
npx @entro-auth/cli@latest secret
```

### **SAML identity provider**

The `saml-idp` commands decode SAML messages, inspect and test an identity
provider built with `@entro-auth/saml-idp`, check its options, create its signing
key and test requests, and turn a service provider's metadata into
configuration. They need that package, which
the CLI does not install: run them in a project that has it.

```bash title="terminal"
npx @entro-auth/cli@latest saml-idp --help
```

## License

MIT
