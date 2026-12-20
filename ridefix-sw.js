self.addEventListener("push", (event) => {
  event.waitUntil(
    self.registration.showNotification("Ridefix • Booking alerts", {
      body: "Open your dashboard to check new requests.",
      icon: new URL("mark.svg", self.registration.scope).href,
    }),
  );
});
self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  event.waitUntil(
    self.clients.openWindow(new URL("?alerts", self.registration.scope).href),
  );
});
