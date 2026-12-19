// Mock gateway. Swap for Razorpay/Stripe test mode later; keep the same return shape.
exports.charge = async ({ method, amount, simulateFail }) => {
  await new Promise((r) => setTimeout(r, 900));
  if (simulateFail) return { ok: false, reason: 'Payment declined by bank' };
  return { ok: true, id: 'PAY_' + Math.random().toString(36).slice(2, 10).toUpperCase(), method, amount };
};
