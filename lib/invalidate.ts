import type { QueryClient, QueryKey } from "@tanstack/react-query";

const stockKeys = [["products"], ["product"], ["inventory"]] as const;

function refresh(client: QueryClient, keys: readonly QueryKey[]) {
  return Promise.all(keys.map((queryKey) => client.invalidateQueries({ queryKey })));
}

export function invalidateOrder(
  client: QueryClient,
  ...[change, id]: [change: "create"] | [
    change: "edit" | "editStock" | "deliver" | "cancel" | "collection" | "delete" | "restore",
    id: number,
  ]
) {
  const keys: QueryKey[] = [["orders"]];
  if (change === "delete") client.removeQueries({queryKey: ["order", id], exact: true});
  else if (id !== undefined) keys.push(["order", id]);
  if (change === "collection") {
    keys.push(["reports", "summary"], ["reports", "orders-overview"]);
  } else {
    keys.push(["reports"], ["advertisingPerformance"], ["ads"], ["ad"]);
    if (change === "create" || change === "editStock" || change === "cancel") {
      keys.push(...stockKeys);
    }
  }
  return refresh(client, keys);
}

export function invalidateProducts(client: QueryClient, imagesChanged = false) {
  const keys: QueryKey[] = [...stockKeys];
  if (imagesChanged) keys.push(["orders"], ["order"]);
  return refresh(client, keys);
}
