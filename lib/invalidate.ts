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

export function invalidatePurchase(
  client: QueryClient,
  ...[change, id]: [change: "create"] | [change: "edit" | "delete", id: number]
) {
  const keys: QueryKey[] = [["purchases"], ...stockKeys];
  if (change === "edit") keys.push(["purchase", id]);
  if (change === "delete") {
    // The detail view stays mounted until navigation. Do not refetch a deleted invoice.
    client.removeQueries({ queryKey: ["purchase", id], exact: true });
  }
  // Existing order costs are snapshots, independent of later invoice changes.
  return refresh(client, keys);
}
