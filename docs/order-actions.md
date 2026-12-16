# Order actions

The queue and the detail header share OrderActions. Both open /orders/:id/edit for pending and delivered orders. The form sends changed fields to PATCH /orders/:id using the numeric Nest ID for both imported and regular orders.

- Pending orders support customer, item, delivery, payment and ad changes. External orderId values can be edited (1-24 characters), including on imported orders. A changed items array replaces the full list.
- Delivered orders accept customerName, phone, address, orderId and adId (null removes the link) in the edit form. Display the saved products and financials without editing them. Leave missing addresses blank until supplied.
- Collection and undo send isPaymentReceived alone from the menu. An unknown payment remains unknown until explicitly updated.
- Delivery requires a pending order. Cancellation accepts pending and delivered orders. Both actions use separate PATCH requests.
- Cancelled orders cannot be edited. They can be archived and restored.
