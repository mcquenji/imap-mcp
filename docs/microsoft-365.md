# Microsoft 365 / Exchange Online accounts

**Status: not supported.** `imap-mcp` signs in to mailboxes with a password.
Exchange Online does not accept passwords for IMAP, and many organizations
(universities in particular) do not let their members approve an OAuth app that
reads mail. This page explains the errors, how to check your organization's
policy, and what you can do instead.

## Symptoms

| Protocol | Error | Cause |
| --- | --- | --- |
| IMAP | `Login is disabled` | The server advertises `LOGINDISABLED` and only `AUTH=XOAUTH2`. |
| SMTP | `535 5.7.139 Authentication unsuccessful` | Exchange Online rejected the password sign-in. |

Changing the host, port, SSL setting or password does not help.

You can see what the IMAP server offers without an account:

```console
$ openssl s_client -quiet -connect outlook.office365.com:993
a CAPABILITY
* CAPABILITY IMAP4 IMAP4rev1 AUTH=XOAUTH2 LOGINDISABLED SASL-IR ...
```

## The blocker: admin consent

The protocols are not the problem. Exchange Online supports OAuth 2.0 for IMAP
and SMTP, and both ImapFlow and Nodemailer can use an access token. The problem
is getting permission to request that token.

Under Microsoft's managed consent policy (`microsoft-user-default-recommended`,
the default for new tenants), users cannot approve these delegated permissions
themselves. An administrator has to:

| Approach | Permission | Can a user approve it? |
| --- | --- | --- |
| IMAP with XOAUTH2 | `IMAP.AccessAsUser.All` | No |
| Microsoft Graph | `Mail.Read`, `Mail.ReadWrite` | No |
| SMTP with XOAUTH2 | `SMTP.Send` | Not on the restricted list, but see below |
| Microsoft Graph | `Mail.Send` | Not on the restricted list, but see below |

Moving from IMAP to Microsoft Graph therefore does not avoid the restriction.

Two related policies close the remaining gaps:

- **Approved mail clients.** `microsoft-user-default-allow-consent-apps` lets
  users approve mail access for a fixed list of apps, such as Thunderbird, Apple
  Mail and eM Client. This is why those clients work in the same organization.
  Self-hosted apps are not on the list.
- **Risk-based step-up consent.** This is on by default. It sends consent for
  most newly registered multitenant apps without a verified publisher to an
  administrator, including apps that only ask to send mail.

An organization can also stop members from registering apps
(`allowedToCreateApps: false`).

Using the client ID of Thunderbird or another approved app would get past the
policy by impersonating that app. This project will not do that.

## Check your organization's policy

Sign in as a regular member with the [Azure CLI](https://learn.microsoft.com/cli/azure/)
and read the authorization policy. The request is read-only, but an organization
may block it.

```bash
az login --tenant <your-domain> --allow-no-subscriptions \
  --scope https://graph.microsoft.com/.default
az rest --method get \
  --url https://graph.microsoft.com/v1.0/policies/authorizationPolicy \
  --query defaultUserRolePermissions
```

| `permissionGrantPoliciesAssigned` contains `ManagePermissionGrantsForSelf.` + | Meaning for `imap-mcp` |
| --- | --- |
| `microsoft-user-default-recommended` | Blocked without admin consent |
| `microsoft-user-default-low` | Blocked unless an administrator classified the mail permissions as low impact |
| `microsoft-user-default-legacy` | Users may be able to approve mail access; step-up consent can still apply |
| No such entry | Users cannot approve any app |

## Alternatives

### Forward mail to a supported mailbox

Create a forwarding rule in your organization's mail settings and add the
destination mailbox to `imap-mcp`. This works today and needs no changes here.

- Check that your organization allows external forwarding.
- Only incoming mail that arrives after you create the rule is covered. Existing
  mail and folders are not.
- Replies sent through `imap-mcp` come from the destination address.

### Use an approved client

Thunderbird or Outlook gives full access to the mailbox, including sending from
its address, but does not make it available to MCP clients.

### Ask an administrator to approve an app

This is the only route to full support. An administrator would need to register
an app, or approve one registered elsewhere, with only these delegated
permissions:

- `https://outlook.office.com/IMAP.AccessAsUser.All`
- `https://outlook.office.com/SMTP.Send`
- `offline_access`

They can limit it to named users with **Assignment required**. No
application-wide mailbox permission is needed.

`imap-mcp` would also need OAuth support, which has not been built. Conditional
Access can require a new sign-in after a set time or from a new location, so an
approved server could still need regular reauthorization.

## References

- [Manage app consent policies](https://learn.microsoft.com/entra/identity/enterprise-apps/manage-app-consent-policies)
- [Risk-based step-up consent](https://learn.microsoft.com/entra/identity/enterprise-apps/configure-risk-based-step-up-consent)
- [Publisher verification](https://learn.microsoft.com/entra/identity-platform/publisher-verification-overview)
- [OAuth for IMAP, POP and SMTP](https://learn.microsoft.com/exchange/client-developer/legacy-protocols/how-to-authenticate-an-imap-pop-smtp-application-by-using-oauth)
- [Conditional Access session lifetime](https://learn.microsoft.com/entra/identity/conditional-access/concept-session-lifetime)
