"""Payment adapter layer.

Phase 1 records the payment method a customer chooses. No money moves.
Paymob or Fawry plug in later by subclassing PaymentGateway and
registering the class in GATEWAYS. The rest of the app does not change.
"""

METHODS = ("cash_at_salon", "mobile_wallet", "card")


class PaymentGateway:
    name = "base"

    def create_charge(self, lead, amount_egp):
        raise NotImplementedError("No payment gateway is connected in Phase 1.")

    def refund(self, charge_id, amount_egp):
        raise NotImplementedError("No payment gateway is connected in Phase 1.")


class RecordOnlyGateway(PaymentGateway):
    """Phase 1 behaviour: store the chosen method and nothing else."""

    name = "record_only"

    def create_charge(self, lead, amount_egp):
        return {"status": "not_charged", "method": lead["payment_method"], "amount_egp": amount_egp}


GATEWAYS = {"record_only": RecordOnlyGateway}


def get_gateway(name="record_only"):
    return GATEWAYS[name]()
