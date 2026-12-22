---
title: Published Data Detail Page
audience: Users
created_on: 2026/12/22
---

# The Published Data Page

Each published data record has its own page at
`/publishedDatasets/<doi>`. The page is organized in cards ("sections"):

- **Publication Status** — the current status (`private`, `public`,
  `registered`) and, when registered, the registration time. Depending on the
  status and whether you are logged in, this card shows the workflow buttons:
  **Publish** (private), **Register** (public), **Amend** (registered).
- **General Information** — title, abstract, DOI (with a copy button), the
  landing page URL when the site configures one, and the publication year.
- **Creator Information** — creators and contributors as a name list,
  affiliation and publisher. Only shown when this information exists.
- **File information** — download link, archive size, number of files,
  resource type and data description. Only shown when available.
- **Related Documents** — related publications and the dataset IDs of the
  record, each linking to its dataset page (opens in a new tab).
- **Actions** — the **Edit** button (for records you are allowed to edit).
- **JSON view** — a Show/Hide Metadata toggle that displays the full record as
  JSON.
- **Thumbnail** — a preview image when one is attached.

## What the field types look like

- plain text, dates formatted as `yyyy-MM-dd HH:mm`
- links (URLs and internal dataset links) are clickable
- the copy button next to a value copies it to your clipboard
- tags render as chips
- empty values render as `-` (or are hidden, depending on the site
  configuration)

## Example walkthrough

1. Open a published data record from the published data list.
2. In **General Information**, click the copy icon next to the DOI to copy
   it, or click the landing page URL to open the record on the landing page.
3. In **Related Documents**, click a dataset ID to open that dataset in a
   new tab.
4. In the **JSON view** card, click **Show Metadata** to inspect the raw
   record.

Note: site administrators can reorder, hide or restyle the sections and fields
of this page per deployment (see the admin documentation), so the page may look
slightly different on a given site.

## Related documentation

- Admin: `docs/admin/published-data-detail-configuration.md`
- Technical: `docs/contributors/published-data-detail-custom-view.md`
