function normalizeText(text) {
  return text.toLowerCase().replace(/\s+/g, " ").trim();
}

export function verifyQuote(quote, sourceText) {
  if (
    typeof quote !== "string" ||
    !quote.trim() ||
    typeof sourceText !== "string"
  ) {
    return false;
  }

  return normalizeText(sourceText).includes(
    normalizeText(quote)
  );
}

export function verifyItems(items, sourceText) {
  return items.map((item) => {
    if (
      item.status === "Confirmed" &&
      !verifyQuote(item.quote, sourceText)
    ) {
      return {
        ...item,
        status: "Unclear",
        quote: "",
      };
    }

    return item;
  });
}