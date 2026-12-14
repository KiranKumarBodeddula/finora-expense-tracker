import API from "./axios";
import { loadFinanceCollection } from "./financeCollections";

export async function loadSharedGroups() {
  await loadFinanceCollection("groups");
  const response = await API.get("/groups");
  return response.data.groups || [];
}

export async function createSharedGroup(group) {
  const response = await API.post("/groups", { group });
  return response.data.group;
}

export async function updateSharedGroup(group) {
  const response = await API.put(`/groups/${group.recordId}`, { group });
  return response.data.group;
}

export async function addSharedGroupActivity(groupId, kind, record) {
  const response = await API.post(`/groups/${groupId}/activity`, { kind, record });
  return response.data.group;
}

export async function createGroupInvite(groupId) {
  const response = await API.post(`/groups/${groupId}/invite`);
  return response.data.token;
}

export async function revokeGroupInvite(groupId) {
  await API.delete(`/groups/${groupId}/invite`);
}

export async function removeSharedGroupMember(groupId, userId) {
  const response = await API.delete(`/groups/${groupId}/members/${userId}`);
  return response.data.group;
}

export async function getGroupInvite(token) {
  const response = await API.get(`/group-invites/${encodeURIComponent(token)}`);
  return response.data;
}

export async function acceptGroupInvite(token) {
  const response = await API.post(
    `/group-invites/${encodeURIComponent(token)}/accept`
  );
  return response.data;
}
