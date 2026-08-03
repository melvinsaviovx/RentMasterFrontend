# Rent Master frontend release checklist

1. Run `npm ci`.
2. Run `npm run build:production`.
3. Test the generated site at desktop, tablet and mobile widths.
4. Test in current Chrome, Safari, Edge and Firefox.
5. Confirm that the live site forwards `/api/v1` requests to the Rent Master service.
6. Serve the site only through HTTPS.
7. Add the hosting provider's security headers and compression settings.
8. Confirm that no sample credentials or private settings appear in the generated files.
9. Complete the Owner, Tenant and Admin UAT journeys before release.
