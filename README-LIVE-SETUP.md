# Grinholt Goods Premium Live Website

This version has two modes:

1. **Local preview mode**  
   Double-click `index.html`. The built-in seven-product catalog is shown, so the design works without hosting.

2. **Live catalog mode**  
   Deploy the folder to Cloudflare Pages and add a private Printify API token. The site then reads visible products from the Printify shop through a server-side Pages Function.

## What automatically updates

After the live connection is enabled:

- newly published visible products appear automatically
- product titles update
- descriptions update
- Printify mockup images update
- prices update
- unpublished/hidden products disappear
- product categories are assigned from titles and tags

The API response is cached for roughly 10 minutes, so a new product may take a few minutes to appear.

## Why Cloudflare Pages is required

Printify does not allow direct browser API calls. The private token must remain on the server. The included file at:

`functions/api/products.js`

acts as the secure middle layer. Do not put the API token inside `script.js`, `index.html`, GitHub or any public file.

## Step 1 — Generate the safest token

In Printify:

1. Open **My Profile**
2. Open **Connections**
3. Generate a Personal Access Token
4. Select only:
   - `shops.read`
   - `products.read`
5. Copy the token once and keep it private

Do not send the token in a chat or publish it in GitHub.

## Step 2 — Upload this folder to GitHub

Create a GitHub repository and upload the contents of this folder.

Important: upload the files and folders inside the ZIP, including the `functions` folder.

## Step 3 — Connect GitHub to Cloudflare Pages

In Cloudflare:

1. Open **Workers & Pages**
2. Choose **Create application**
3. Choose **Pages**
4. Choose **Connect to Git**
5. Select the GitHub repository
6. Framework preset: **None**
7. Build command: leave blank
8. Build output directory: `/`
9. Deploy

## Step 4 — Add the private token

In the Cloudflare Pages project:

1. Open **Settings**
2. Open **Variables and Secrets**
3. Add a secret:
   - Name: `PRINTIFY_TOKEN`
   - Value: your Printify token
4. Add a normal variable:
   - Name: `PRINTIFY_SHOP_TITLE`
   - Value: `GrinholtGoods`
5. Optional variable:
   - Name: `PRINTIFY_STORE_URL`
   - Value: `https://grinholtgoods.printify.me/`
6. Redeploy the project

Once active, the site header changes from **Preview catalog** to **Live catalog**.

## Checkout behavior

The website is a premium front end. Product selection and checkout remain in the Printify Pop-Up Store.

The API often provides the public product handle after publishing. When a specific public product handle is unavailable, the button safely opens the main Grinholt Goods Pop-Up Store instead.

## Security

- Never place `PRINTIFY_TOKEN` in frontend code.
- Never commit it to GitHub.
- Generate a read-only token.
- Printify Personal Access Tokens expire and must be replaced when expired.
