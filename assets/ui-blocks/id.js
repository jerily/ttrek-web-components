let sequence = 0;

export function uniqueId(doc) {
  let id;
  do { id = "ttrek-ui-" + ++sequence; } while (doc.getElementById(id));
  return id;
}
