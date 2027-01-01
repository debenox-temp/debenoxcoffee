"use client";

import * as React from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { KeyRound, Loader2, Plus, Trash2, UserRound } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select } from "@/components/ui/select";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { formatDate } from "@/lib/format";
import type { UserRecord } from "@/lib/users";

const createSchema = z.object({
  username: z.string().min(3, "At least 3 characters").regex(/^[a-zA-Z0-9._-]+$/, "Letters, numbers, . _ - only"),
  email: z.string().email().optional().or(z.literal("")),
  password: z.string().min(4, "At least 4 characters"),
  role: z.enum(["admin", "customer"]),
  name: z.string().optional(),
  mobile_no: z.string().optional(),
});

export function UsersManager({ currentUserId }: { currentUserId: string }) {
  const [users, setUsers] = React.useState<UserRecord[]>([]);
  const [loading, setLoading] = React.useState(true);
  const [error, setError] = React.useState<string | null>(null);
  const [notice, setNotice] = React.useState<string | null>(null);
  const [resetting, setResetting] = React.useState<string | null>(null);

  const form = useForm<z.infer<typeof createSchema>>({
    resolver: zodResolver(createSchema),
    defaultValues: { username: "", email: "", password: "", role: "customer", name: "", mobile_no: "" },
  });

  async function load() {
    setLoading(true);
    try {
      const res = await fetch("/api/admin/users");
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? "Failed to load users");
      setUsers(data.users);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load users");
    } finally {
      setLoading(false);
    }
  }

  React.useEffect(() => {
    void load();
  }, []);

  async function onCreate(values: z.infer<typeof createSchema>) {
    setError(null);
    setNotice(null);
    try {
      const res = await fetch("/api/admin/users", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(values),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error ?? "Failed to add user");
        return;
      }
      form.reset();
      setNotice(`User "${data.user.username}" added.`);
      await load();
    } catch {
      setError("Something went wrong. Please try again.");
    }
  }

  async function onReset(id: string, username: string) {
    const password = window.prompt(`New password for "${username}" (min 4 characters):`);
    if (!password) return;
    setError(null);
    setNotice(null);
    setResetting(id);
    try {
      const res = await fetch(`/api/admin/users/${id}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ password }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error ?? "Failed to reset password");
        return;
      }
      setNotice(`Password reset for "${username}".`);
    } catch {
      setError("Something went wrong. Please try again.");
    } finally {
      setResetting(null);
    }
  }

  async function onDelete(id: string, username: string) {
    if (!window.confirm(`Delete user "${username}"? This also removes their customer record.`)) return;
    setError(null);
    setNotice(null);
    try {
      const res = await fetch(`/api/admin/users/${id}`, { method: "DELETE" });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error ?? "Failed to delete user");
        return;
      }
      setNotice(`User "${username}" deleted.`);
      await load();
    } catch {
      setError("Something went wrong. Please try again.");
    }
  }

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader>
          <CardTitle>Add user</CardTitle>
          <CardDescription>Create a customer or administrator login account</CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={form.handleSubmit(onCreate)} className="grid gap-4 md:grid-cols-3">
            <div className="space-y-2">
              <Label htmlFor="username">Username</Label>
              <Input id="username" placeholder="jane" {...form.register("username")} />
              {form.formState.errors.username && (
                <p className="text-sm text-destructive">{form.formState.errors.username.message}</p>
              )}
            </div>
            <div className="space-y-2">
              <Label htmlFor="email">Email</Label>
              <Input id="email" type="email" placeholder="jane@example.com" {...form.register("email")} />
            </div>
            <div className="space-y-2">
              <Label htmlFor="password">Password</Label>
              <Input id="password" type="password" placeholder="••••••••" {...form.register("password")} />
              {form.formState.errors.password && (
                <p className="text-sm text-destructive">{form.formState.errors.password.message}</p>
              )}
            </div>
            <div className="space-y-2">
              <Label htmlFor="role">Role</Label>
              <Select id="role" {...form.register("role")}>
                <option value="customer">Customer</option>
                <option value="admin">Admin</option>
              </Select>
            </div>
            <div className="space-y-2">
              <Label htmlFor="name">Full name (customers)</Label>
              <Input id="name" placeholder="Jane Doe" {...form.register("name")} />
            </div>
            <div className="space-y-2">
              <Label htmlFor="mobile_no">Phone</Label>
              <Input id="mobile_no" placeholder="+256 7XX XXX XXX" {...form.register("mobile_no")} />
            </div>

            {error && <div className="rounded-md border border-destructive bg-destructive/10 p-3 text-sm text-destructive md:col-span-3">{error}</div>}
            {notice && <div className="rounded-md border border-emerald-600/30 bg-emerald-600/10 p-3 text-sm text-emerald-700 md:col-span-3">{notice}</div>}

            <div className="md:col-span-3">
              <Button type="submit" disabled={form.formState.isSubmitting}>
                {form.formState.isSubmitting ? <Loader2 className="h-4 w-4 animate-spin" /> : <Plus className="h-4 w-4" />}
                Add user
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>

      <Card>
        <CardContent className="p-0">
          {loading ? (
            <p className="p-6 text-sm text-muted-foreground">Loading users…</p>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>User</TableHead>
                  <TableHead>Email</TableHead>
                  <TableHead>Role</TableHead>
                  <TableHead>Customer</TableHead>
                  <TableHead>Created</TableHead>
                  <TableHead className="text-right">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {users.map((u) => (
                  <TableRow key={u.id}>
                    <TableCell>
                      <div className="flex items-center gap-2 font-medium">
                        <UserRound className="h-4 w-4 text-muted-foreground" /> {u.username}
                      </div>
                    </TableCell>
                    <TableCell>{u.email ?? "—"}</TableCell>
                    <TableCell>
                      <Badge variant={u.role === "admin" ? "default" : "muted"}>
                        {u.role === "admin" ? "Admin" : "Customer"}
                      </Badge>
                    </TableCell>
                    <TableCell>{u.customer_name ?? "—"}</TableCell>
                    <TableCell>{formatDate(u.created_at)}</TableCell>
                    <TableCell className="text-right">
                      <div className="flex items-center justify-end gap-1">
                        <Button
                          variant="ghost"
                          size="sm"
                          disabled={resetting === u.id || u.id === currentUserId}
                          onClick={() => onReset(u.id, u.username)}
                        >
                          {resetting === u.id ? <Loader2 className="h-4 w-4 animate-spin" /> : <KeyRound className="h-4 w-4" />}
                          <span className="sr-only">Reset password</span>
                        </Button>
                        <Button
                          variant="ghost"
                          size="sm"
                          disabled={u.id === currentUserId}
                          onClick={() => onDelete(u.id, u.username)}
                        >
                          <Trash2 className="h-4 w-4 text-destructive" />
                          <span className="sr-only">Delete</span>
                        </Button>
                      </div>
                    </TableCell>
                  </TableRow>
                ))}
                {users.length === 0 && (
                  <TableRow>
                    <TableCell colSpan={6} className="p-6 text-center text-sm text-muted-foreground">
                      No users yet.
                    </TableCell>
                  </TableRow>
                )}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
