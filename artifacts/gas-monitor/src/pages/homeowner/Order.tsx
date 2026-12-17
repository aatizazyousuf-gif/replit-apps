import { useQuery } from "@tanstack/react-query";
import { Preferences } from "@capacitor/preferences";
import React, { useState } from "react";
import { AppLayout } from "@/layouts/Layout";
import { useCreateRefillOrder, useGetMySupplier } from "@workspace/api-client-react";
import { useLocation } from "wouter";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { useToast } from "@/hooks/use-toast";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { Label } from "@/components/ui/label";

export default function HomeownerOrder() {
  const [, setLocation] = useLocation();
  const { toast } = useToast();
  const createOrder = useCreateRefillOrder();
  // How many cylinders of each size the linked supplier can deliver.
  const { data: stock } = useQuery({
    queryKey: ["homeowner-stock"],
    refetchInterval: 10000,
    queryFn: async (): Promise<Record<string, number>> => {
      const { value } = await Preferences.get({ key: "authToken" });
      const res = await fetch("/api/homeowner/stock", { headers: value ? { Authorization: `Bearer ${value}` } : {} });
      if (!res.ok) throw new Error("Could not load stock");
      return res.json();
    },
  });
  const isSoldOut = (kg: number) => stock?.[String(kg)] === 0;
  const { data: supplier } = useGetMySupplier();

  const [deliveryType, setDeliveryType] = useState<"standard" | "express" | "emergency">("standard");
  const [volume, setVolume] = useState("12");
  const [notes, setNotes] = useState("");

  const basePricePerKg = 250;
  const fees = {
    standard: 0,
    express: 150,
    emergency: 450
  };

  const volumeNum = parseFloat(volume) || 0;
  const subtotal = volumeNum * basePricePerKg;
  const deliveryFee = fees[deliveryType];
  const inspectionFee = 50;
  const total = subtotal + deliveryFee + inspectionFee;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (volumeNum <= 0) {
      toast({ title: "Invalid Volume", description: "Please enter a valid amount.", variant: "destructive" });
      return;
    }
    if (!supplier) {
      toast({ title: "No Supplier Linked", description: "You need to be linked to a supplier before ordering. Ask your supplier to add you as a customer.", variant: "destructive" });
      return;
    }
    
    createOrder.mutate(
      { data: { deliveryType, volumeGallons: volumeNum, notes, supplierId: supplier.id } },
      {
        onSuccess: () => {
          toast({ title: "Order Placed", description: "Your refill order has been received." });
          setLocation("/refills");
        },
        onError: (error) => {
          toast({ title: "Order Failed", description: String((error as Error)?.message ?? "Could not place order."), variant: "destructive" });
        }
      }
    );
  };

  return (
    <AppLayout title="Order Refill">
      <form onSubmit={handleSubmit} className="space-y-6">
        
        {!supplier && (
          <Card className="bg-[var(--color-error-container)]/30 border border-[var(--color-error)] p-4">
            <div className="flex items-center gap-3">
              <span className="material-icons text-[var(--color-error)]">warning</span>
              <p className="text-sm text-[var(--color-on-surface)]">
                You're not linked to a supplier yet. Ask your gas supplier to add you as a customer (using this account's email) before placing an order.
              </p>
            </div>
          </Card>
        )}

        <div className="space-y-3">
          <Label className="text-sm font-semibold text-[var(--color-on-surface)]">Delivery Urgency</Label>
          <RadioGroup value={deliveryType} onValueChange={(v) => setDeliveryType(v as any)} className="grid gap-3">
            
            <Label htmlFor="standard" className="cursor-pointer [&:has([data-state=checked])>div]:border-[var(--color-primary)] [&:has([data-state=checked])>div]:bg-[var(--color-primary-fixed)] [&:has([data-state=checked])>div]:shadow-sm">
              <RadioGroupItem value="standard" id="standard" className="sr-only" />
              <div className="flex items-center justify-between p-4 rounded-xl border-2 border-[var(--color-outline-variant)] bg-[var(--color-surface-container-lowest)] transition-all">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-full bg-[var(--color-surface-container)] flex items-center justify-center text-[var(--color-primary)]">
                    <span className="material-icons">local_shipping</span>
                  </div>
                  <div>
                    <h4 className="font-bold text-[var(--color-on-surface)]">Standard</h4>
                    <p className="text-xs text-[var(--color-on-surface-variant)]">3-5 business days</p>
                  </div>
                </div>
                <span className="font-mono font-semibold">Free</span>
              </div>
            </Label>

            <Label htmlFor="express" className="cursor-pointer [&:has([data-state=checked])>div]:border-[var(--color-secondary)] [&:has([data-state=checked])>div]:bg-[var(--color-surface-container-low)] [&:has([data-state=checked])>div]:shadow-sm">
              <RadioGroupItem value="express" id="express" className="sr-only" />
              <div className="flex items-center justify-between p-4 rounded-xl border-2 border-[var(--color-outline-variant)] bg-[var(--color-surface-container-lowest)] transition-all">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-full bg-[var(--color-surface-container)] flex items-center justify-center text-[var(--color-secondary)]">
                    <span className="material-icons">bolt</span>
                  </div>
                  <div>
                    <h4 className="font-bold text-[var(--color-on-surface)]">Express</h4>
                    <p className="text-xs text-[var(--color-on-surface-variant)]">Next business day</p>
                  </div>
                </div>
                <span className="font-mono font-semibold">+Rs 150</span>
              </div>
            </Label>

            <Label htmlFor="emergency" className="cursor-pointer [&:has([data-state=checked])>div]:border-[var(--color-error)] [&:has([data-state=checked])>div]:bg-[var(--color-error-container)]/30 [&:has([data-state=checked])>div]:shadow-sm">
              <RadioGroupItem value="emergency" id="emergency" className="sr-only" />
              <div className="flex items-center justify-between p-4 rounded-xl border-2 border-[var(--color-outline-variant)] bg-[var(--color-surface-container-lowest)] transition-all">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-full bg-[var(--color-error-container)] flex items-center justify-center text-[var(--color-on-error-container)]">
                    <span className="material-icons text-[var(--color-error)]">warning</span>
                  </div>
                  <div>
                    <h4 className="font-bold text-[var(--color-on-surface)]">Emergency</h4>
                    <p className="text-xs text-[var(--color-on-surface-variant)]">Same day / Within hours</p>
                  </div>
                </div>
                <span className="font-mono font-semibold">+Rs 450</span>
              </div>
            </Label>
            
          </RadioGroup>
        </div>

        <div className="space-y-3">
          <Label className="text-sm font-semibold text-[var(--color-on-surface)]">Choose Cylinder</Label>
          <div className="grid grid-cols-3 gap-2">
            {[{ kg: 12, use: "Residential" }, { kg: 15, use: "Residential" }, { kg: 45, use: "Commercial" }].map((c) => (
              <button
                key={c.kg}
                type="button"
                disabled={isSoldOut(c.kg)}
                onClick={() => setVolume(String(c.kg))}
                className={`rounded-xl border-2 p-3 text-center disabled:opacity-50 disabled:line-through ${volumeNum === c.kg ? "border-[var(--color-primary)] bg-[var(--color-primary)] text-[var(--color-on-primary)]" : "border-[var(--color-outline-variant)] text-[var(--color-on-surface)]"}`}
              >
                <span className="block text-lg font-mono font-bold">{c.kg} kg</span>
                <span className="block text-xs">{c.use}</span>
                {isSoldOut(c.kg) && <span className="block text-xs font-bold text-[var(--color-error)]">Sold out</span>}
              </button>
            ))}
          </div>
          {[12, 15, 45].some(isSoldOut) && (
            <p className="text-sm text-[var(--color-error)]">
              {[12, 15, 45].every(isSoldOut) ? "All sizes are sold out. Please wait until your supplier restocks." : "Some sizes are sold out. Please wait for restocking or choose another size."}
            </p>
          )}
        </div>

        <div className="space-y-3">
          <Label className="text-sm font-semibold text-[var(--color-on-surface)]">Delivery Notes (Optional)</Label>
          <Textarea 
            placeholder="Gate code, dog warning, specific tank location..." 
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            className="bg-[var(--color-surface-container-lowest)]"
          />
        </div>

        <Card className="bg-[var(--color-surface-container-high)] p-4 border border-[var(--color-outline-variant)]">
          <div className="space-y-2 text-sm">
            <div className="flex justify-between text-[var(--color-on-surface-variant)]">
              <span>Subtotal ({volumeNum} kg)</span>
              <span className="font-mono">Rs {subtotal.toFixed(2)}</span>
            </div>
            <div className="flex justify-between text-[var(--color-on-surface-variant)]">
              <span>Delivery Fee</span>
              <span className="font-mono">Rs {deliveryFee.toFixed(2)}</span>
            </div>
            <div className="flex justify-between text-[var(--color-on-surface-variant)]">
              <span>Safety Inspection Fee</span>
              <span className="font-mono">Rs {inspectionFee.toFixed(2)}</span>
            </div>
            <div className="border-t border-[var(--color-outline-variant)] pt-2 mt-2 flex justify-between font-bold text-lg text-[var(--color-on-surface)]">
              <span>Total</span>
              <span className="font-mono">Rs {total.toFixed(2)}</span>
            </div>
          </div>
        </Card>

        <Button 
          type="submit" 
          disabled={createOrder.isPending || volumeNum <= 0 || !supplier || isSoldOut(volumeNum)} 
          className="w-full h-14 text-lg bg-[var(--color-primary)] hover:bg-[var(--color-primary-container)] text-[var(--color-on-primary)] shadow-md"
        >
          {createOrder.isPending ? "Processing..." : `Place Order — Rs ${total.toFixed(2)}`}
        </Button>
        
      </form>
    </AppLayout>
  );
}
