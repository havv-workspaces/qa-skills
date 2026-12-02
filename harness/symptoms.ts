// Symptom-only bug reports given to Claude in the measurement (no cause, no fix, no source hints).
export const SYMPTOMS: Record<string, string> = {
  B01: 'I add an item to the cart from the product list, but the Cart counter in the header still shows 0 until I reload the page.',
  B02: 'The cart total looks too low when I buy more than one of the same product. Two keyboards and a mouse should cost 2 x 49.99 + 29.99.',
  B03: 'On the product list I typed 0 as the quantity and pressed Add to cart. Nothing happens and I get no explanation.',
  B04: 'I managed to register an account with a 5 character password, which should not be allowed.',
  B05: 'A screen reader announces the search box on the product list as an unlabeled edit field.',
  B06: 'A screen reader reads the product images on the product list as just "image" or the file name, with no description.',
  B07: 'Clicking "Cart" in the top navigation shows a "Not found" page.',
  B08: 'After I log in with valid credentials I end up on the home page instead of my account page.',
  B09: 'The products list API returns the same items for page 1 and page 2, so I can never see the later products.',
  B10: 'I can add a product that does not exist to the cart through the API and it answers OK, then the cart shows a strange "Unknown" line.',
};
