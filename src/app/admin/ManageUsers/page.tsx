import { getAllUsers } from "@/lib/services/analytics-users";
import { ManageUsersClient } from "@/components/admin/ManageUsersClient";

export const dynamic = "force-dynamic";

export default async function ManageUsersPage() {
  const users = await getAllUsers();
  return <ManageUsersClient users={users} />;
}
