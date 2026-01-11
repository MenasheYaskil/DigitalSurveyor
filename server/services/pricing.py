from typing import Dict

PRICE_LIST = {
    'painting': 50.0,
    'plaster': 30.0,
    'flooring': 80.0
}

FIXED_COST = 100.0

class Estimate:
    def __init__(self, total_cost: float, needs_review: bool):
        self.total_cost = total_cost
        self.needs_review = needs_review

class PricingService:
    @staticmethod
    def calculate_estimate(area_sqm: float, damage_type: str = 'painting') -> dict:
        """
        Calculates a detailed estimate including labor, material, and tax.
        """
        rates = {
            'painting': {'labor': 35, 'material': 15},
            'plaster': {'labor': 45, 'material': 15},
            'flooring': {'labor': 60, 'material': 40},
            'custom': {'labor': 50, 'material': 30}
        }
        
        selected_rate = rates.get(damage_type, rates['painting'])
        
        labor_cost = area_sqm * selected_rate['labor']
        material_cost = area_sqm * selected_rate['material']
        subtotal = labor_cost + material_cost + FIXED_COST
        
        # VAT 17% (Israel standard)
        vat = subtotal * 0.17
        total = subtotal + vat
        
        return {
            "labor_cost": round(labor_cost, 2),
            "material_cost": round(material_cost, 2),
            "fixed_setup_fee": FIXED_COST,
            "subtotal": round(subtotal, 2),
            "vat": round(vat, 2),
            "total_estimated_cost": round(total, 2),
            "needs_manual_review": area_sqm > 15.0 or total > 10000
        }
