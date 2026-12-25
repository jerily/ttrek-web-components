# Stripe checkout

Declare `stripe-js` in `assetBundles`. In your checkout handler use `asset resolve stripe-js`, then pass its `module` URL and your publishable key to the checkout page.

```js
const { loadStripe } = await import(moduleUrl);
const stripe = await loadStripe(publishableKey);
```

Use the returned Stripe client with the checkout session created by your server.
