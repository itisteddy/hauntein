# Test fixtures

These files are hand-written to match the documented response shapes of the Gemini
`generateContent` API and the USDA FoodData Central `foods/search` endpoint. They are not live
recordings (no API keys were available when they were written) and the values are not
verified. Some FDC ids and names are synthetic, for example ids starting `9990`.
Replace them with recorded responses when a key is available. Tests never call the network.
