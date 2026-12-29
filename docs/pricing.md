# Pricing page

The public `/pricing` route shows five offers. Cloudflare supplies the
country for each request. NG selects naira. All other countries and unknown
locations use US dollars. The same rule applies on `/billing`.

| Plan | Nigeria | Other countries | Included credits |
| --- | ---: | ---: | ---: |
| Free | ₦0 | $0 | 75 once |
| Starter | ₦7,000 | $7 | 1,000 |
| Pro | ₦15,000 | $12 | 2,400 |
| Business | ₦30,000 | $25 | 5,200 |
| Custom | By quote | By quote | Agreed allowance |

Compare plans by price, credit allowance and workspace size. Keep usage rates
and page-to-minute calculations out of customer-facing copy. Each file has a
limit of 30 MB and 50 pages. People can reopen a saved deck for free. Live
following uses credits during rehearsals and presentations.

The welcome offer applies to the first Google signup. Existing accounts and
workspace invitations do not get another grant. Each monthly renewal requires
a new bank transfer in Nigeria or a new card payment elsewhere. Monthly credits
expire at the end of the billing period. In Nigeria, ₦1,000 buys 100 credits.
USD top-ups start at $3 for 300 credits. Each whole dollar buys 100 credits.

The Worker and the API need the same private `PRICING_SIGNING_KEY`. Use at
least 32 random bytes encoded as text. Keep the value out of `NEXT_PUBLIC_*`.
For local tests use a temporary key on both sides. The Worker reads
`request.cf.country` for the page and for `POST /api/pricing-proof`. The
browser sends the signed-in buyer's UUID, then forwards the signed currency
to the billing API. If the currency changes, reload the billing page before
paying. The API calculates the charge and verifies each payment. Release
the website and API together after the database migration.

The free action opens `/login`. Custom opens an email to sales. The pricing page
uses the existing brand fonts, colors, header, and footer.

Visitors can open `/pricing` directly or use Pricing in the header or footer.
