import React, { useState } from "react";
import { AppLayout } from "@/layouts/Layout";
import { useGetInventory, useCreateInventoryItem, useUpdateInventoryItem, getGetInventoryQueryKey } from "@workspace/api-client-react";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Skeleton } from "@/components/ui/skeleton";
import { useToast } from "@/hooks/use-toast";
import { useQueryClient } from "@tanstack/react-query";
import { format } from "date-fns";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";

export default function SupplierInventory() {
  const { data: inventory, isLoading } = useGetInventory();
  const updateMutation = useUpdateInventoryItem();
  const createMutation = useCreateInventoryItem();
  const queryClient = useQueryClient();
  const { toast } = useToast();

  const [editId, setEditId] = useState<number | null>(null);
  const [editQty, setEditQty] = useState("");
  const [editPrice, setEditPrice] = useState("");

  const [isAddDialogOpen, setIsAddDialogOpen] = useState(false);
  const [newCylinderType, setNewCylinderType] = useState("");
  const [newQty, setNewQty] = useState("");
  const [newPrice, setNewPrice] = useState("");

  const handleAdd = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newCylinderType.trim()) return;

    createMutation.mutate(
      {
        data: {
          cylinderType: newCylinderType,
          quantityAvailable: parseInt(newQty) || 0,
          pricePerUnit: newPrice ? parseFloat(newPrice) : undefined,
        }
      },
      {
        onSuccess: () => {
          toast({ title: "Item Added", description: "New inventory item created." });
          queryClient.invalidateQueries({ queryKey: getGetInventoryQueryKey() });
          setNewCylinderType("");
          setNewQty("");
          setNewPrice("");
          setIsAddDialogOpen(false);
        },
        onError: () => {
          toast({ title: "Failed to Add", description: "Could not create inventory item.", variant: "destructive" });
        }
      }
    );
  };

  const handleEdit = (item: any) => {
    setEditId(item.id);
    setEditQty(item.quantityAvailable.toString());
    setEditPrice(item.pricePerUnit?.toString() || "");
  };

  const handleSave = (id: number) => {
    updateMutation.mutate(
      { id, data: { quantityAvailable: parseInt(editQty) || 0, pricePerUnit: parseFloat(editPrice) || undefined } },
      {
        onSuccess: () => {
          queryClient.invalidateQueries({ queryKey: getGetInventoryQueryKey() });
          setEditId(null);
        }
      }
    );
  };

  return (
    <AppLayout title="Inventory">
      <div className="space-y-6">
        <Dialog open={isAddDialogOpen} onOpenChange={setIsAddDialogOpen}>
          <DialogTrigger asChild>
            <Button className="w-full bg-[var(--color-primary)] hover:bg-[var(--color-primary-container)] text-[var(--color-on-primary)]">
              <span className="material-icons text-sm mr-2">add</span>
              Add Inventory Item
            </Button>
          </DialogTrigger>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>Add Inventory Item</DialogTitle>
            </DialogHeader>
            <form onSubmit={handleAdd} className="space-y-4 pt-2">
              <div className="space-y-2">
                <Label>Cylinder Type</Label>
                <select
                    value={newCylinderType}
                    onChange={(e) => setNewCylinderType(e.target.value)}
                    className="w-full h-10 rounded-md border border-[var(--color-outline-variant)] bg-[var(--color-surface)] px-3 text-sm"
                  >
                    <option value="">Choose size…</option>
                    <option value="12 kg">12 kg (Residential)</option>
                    <option value="15 kg">15 kg (Residential)</option>
                    <option value="45 kg">45 kg (Commercial)</option>
                  </select>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-2">
                  <Label>Quantity Available</Label>
                  <Input type="number" value={newQty} onChange={(e) => setNewQty(e.target.value)} placeholder="0" />
                </div>
                <div className="space-y-2">
                  <Label>Price/Unit</Label>
                  <Input type="number" step="0.01" value={newPrice} onChange={(e) => setNewPrice(e.target.value)} placeholder="0.00" />
                </div>
              </div>
              <Button type="submit" disabled={createMutation.isPending || !newCylinderType.trim()} className="w-full bg-[var(--color-primary)] text-[var(--color-on-primary)]">
                {createMutation.isPending ? "Adding..." : "Add Item"}
              </Button>
            </form>
          </DialogContent>
        </Dialog>

        <div className="grid grid-cols-1 gap-4">
          {isLoading ? (
            [1, 2, 3].map(i => <Skeleton key={i} className="h-32 w-full rounded-xl" />)
          ) : inventory?.length === 0 ? (
            <div className="flex flex-col items-center justify-center text-center p-10 text-[var(--color-on-surface-variant)]">
              <span className="material-icons text-4xl mb-2 opacity-50">inventory_2</span>
              <p>No inventory items yet. Add your first one above.</p>
            </div>
          ) : (
            inventory?.map(item => (
              <Card key={item.id} className="bg-[var(--color-surface-container-lowest)] p-5 border border-[var(--color-outline-variant)] shadow-sm rounded-xl">
                <div className="flex justify-between items-start mb-4">
                  <div className="flex items-center gap-3">
                    <div className="w-12 h-12 rounded-full bg-[var(--color-surface-container)] flex items-center justify-center text-[var(--color-primary)]">
                      <span className="material-icons">propane</span>
                    </div>
                    <div>
                      <h3 className="font-bold text-[var(--color-on-surface)] text-lg capitalize">{item.cylinderType}</h3>
                      <p className="text-xs text-[var(--color-on-surface-variant)]">Updated {format(new Date(item.updatedAt), 'MMM d, h:mm a')}</p>
                    </div>
                  </div>
                  {editId !== item.id && (
                    <Button variant="ghost" size="icon" onClick={() => handleEdit(item)} className="text-[var(--color-on-surface-variant)]">
                      <span className="material-icons text-sm">edit</span>
                    </Button>
                  )}
                </div>

                {editId === item.id ? (
                  <div className="space-y-3 bg-[var(--color-surface-container-low)] p-3 rounded-lg border border-[var(--color-outline-variant)]">
                    <div className="grid grid-cols-2 gap-3">
                      <div>
                        <label className="text-xs font-medium text-[var(--color-on-surface-variant)]">Quantity</label>
                        <Input type="number" value={editQty} onChange={e => setEditQty(e.target.value)} className="mt-1 h-8" />
                      </div>
                      <div>
                        <label className="text-xs font-medium text-[var(--color-on-surface-variant)]">Price/Unit</label>
                        <Input type="number" step="0.01" value={editPrice} onChange={e => setEditPrice(e.target.value)} className="mt-1 h-8" />
                      </div>
                    </div>
                    <div className="flex gap-2 justify-end pt-2">
                      <Button size="sm" variant="ghost" onClick={() => setEditId(null)}>Cancel</Button>
                      <Button size="sm" onClick={() => handleSave(item.id)} disabled={updateMutation.isPending} className="bg-[var(--color-primary)] text-[var(--color-on-primary)]">Save</Button>
                    </div>
                  </div>
                ) : (
                  <div className="grid grid-cols-2 gap-4">
                    <div className="bg-[var(--color-surface-container)] rounded-lg p-3">
                      <p className="text-xs font-medium text-[var(--color-on-surface-variant)] uppercase mb-1">Available</p>
                      <p className="text-xl font-bold font-mono text-[var(--color-on-surface)]">{item.quantityAvailable}</p>
                    </div>
                    <div className="bg-[var(--color-surface-container)] rounded-lg p-3">
                      <p className="text-xs font-medium text-[var(--color-on-surface-variant)] uppercase mb-1">Price</p>
                      <p className="text-xl font-bold font-mono text-[var(--color-on-surface)]">Rs {item.pricePerUnit?.toFixed(2) || 'N/A'}</p>
                    </div>
                  </div>
                )}
              </Card>
            ))
          )}
        </div>
      </div>
    </AppLayout>
  );
}
