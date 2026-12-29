import type {RawStatusUpload} from './herpstat';
import type {AppSettings, Created, Ok} from './app';
import type {JobRunPage, JobRunQuery, Job} from './job';
import type {CreatedBridge} from '@ex-operato/api-kit/contracts';
import type {ClimateQuery, SnakeClimate, SnakeStatus} from './status';
import type {BridgeHostInput, BridgeLogPage, BridgeLogQuery, LiveBridge} from './bridge';
import type {AssignSensorInput, DeviceList, GoveeImport, SetGoveeKeyInput} from './device';
import type {CreateHomeInput, Home, InviteMemberInput, Member, UpdateHomeInput} from './home';
import type {CreateLogInput, LogRangeQuery, MoveSnakeInput, ReorderSnakesInput, Snake, SnakeLog, UpsertSnakeInput} from './husbandry';
import type {
  AdminCollection,
  AdminCollectionQuery,
  AdminDevice,
  AdminDeviceQuery,
  AdminFlagInput,
  AdminNameKind,
  AdminPage,
  AdminRef,
  AdminSnake,
  AdminSnakeQuery,
  AdminUser,
  AdminUserDetail,
  AdminUserInput,
  AdminUserQuery,
  AppMe,
  LoginAsResponse,
} from './admin';

type Send = <T>(path: string, init?: {method?: string; body?: unknown}) => Promise<T>;
type RawQuery<T> = {[K in keyof T]?: string};

function withQuery(path: string, query: Record<string, string | undefined>) {
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(query)) if (value) params.set(key, value);
  const text = params.toString();
  return text ? `${path}?${text}` : path;
}

export function createSdk(send: Send) {
  const get = <T>(path: string, query: Record<string, string | undefined> = {}) => send<T>(withQuery(path, query));
  const post = <T>(path: string, body?: unknown) => send<T>(path, {method: 'POST', body});
  const put = <T>(path: string, body: unknown) => send<T>(path, {method: 'PUT', body});
  const del = <T>(path: string) => send<T>(path, {method: 'DELETE'});

  return {
    app: {
      settings: () => get<AppSettings>('/app/settings'),
    },
    auth: {
      me: () => get<AppMe>('/auth/me'),
      endLoginAs: () => post<Ok>('/login-as/end'),
    },
    notifications: {
      clear: () => del<void>('/notifications'),
    },
    homes: {
      list: () => get<Home[]>('/homes'),
      create: (input: CreateHomeInput) => post<Home>('/homes', input),
      update: (homeId: string, input: UpdateHomeInput) => put<Ok>(`/homes/${homeId}`, input),
      status: (homeId: string) => get<SnakeStatus[]>(`/homes/${homeId}/status`),
      devices: (homeId: string) => get<DeviceList>(`/homes/${homeId}/devices`),
      logs: (homeId: string, range: LogRangeQuery) => get<SnakeLog[]>(`/homes/${homeId}/logs`, range),
      members: (homeId: string) => get<Member[]>(`/homes/${homeId}/members`),
      addMember: (homeId: string, input: InviteMemberInput) => post<Ok>(`/homes/${homeId}/members`, input),
      removeMember: (homeId: string, memberId: string) => del<Ok>(`/homes/${homeId}/members/${memberId}`),
      snakes: (homeId: string) => get<Snake[]>(`/homes/${homeId}/snakes`),
      createSnake: (homeId: string, input: UpsertSnakeInput) => post<Snake>(`/homes/${homeId}/snakes`, input),
      reorderSnakes: (homeId: string, input: ReorderSnakesInput) => put<Ok>(`/homes/${homeId}/snakes/order`, input),
    },
    snakes: {
      get: (snakeId: string) => get<Snake>(`/snakes/${snakeId}`),
      update: (snakeId: string, input: UpsertSnakeInput) => put<Snake>(`/snakes/${snakeId}`, input),
      move: (snakeId: string, input: MoveSnakeInput) => put<Ok>(`/snakes/${snakeId}/home`, input),
      remove: (snakeId: string) => del<Ok>(`/snakes/${snakeId}`),
      climate: (snakeId: string, query: ClimateQuery) => get<SnakeClimate>(`/snakes/${snakeId}/climate`, query),
      logs: (snakeId: string, range: LogRangeQuery) => get<SnakeLog[]>(`/snakes/${snakeId}/logs`, range),
      addLog: (snakeId: string, input: CreateLogInput) => post<SnakeLog>(`/snakes/${snakeId}/logs`, input),
      removeLog: (snakeId: string, logId: string) => del<Ok>(`/snakes/${snakeId}/logs/${logId}`),
    },
    devices: {
      remove: (deviceId: string) => del<Ok>(`/devices/${deviceId}`),
      assignSensor: (input: AssignSensorInput) => put<Ok>('/sensor-assignments', input),
      logs: (deviceId: string, query: BridgeLogQuery) => get<BridgeLogPage>(`/bridge/devices/${deviceId}/logs`, query),
      rawStatus: (deviceId: string) => get<RawStatusUpload>(`/bridge/devices/${deviceId}/raw-status`),
      setHost: (deviceId: string, input: BridgeHostInput) => put<Ok>(`/bridge/devices/${deviceId}/host`, input),
      sync: (deviceId: string) => post<Ok>(`/bridge/devices/${deviceId}/sync`),
      resume: (deviceId: string) => post<Ok>(`/bridge/devices/${deviceId}/resume`),
    },
    bridges: {
      list: () => get<LiveBridge[]>('/bridges'),
      create: () => post<CreatedBridge>('/bridges'),
      remove: (bridgeId: string) => del<Ok>(`/bridges/${bridgeId}`),
      logs: (bridgeId: string, query: BridgeLogQuery) => get<BridgeLogPage>(`/bridge/bridges/${bridgeId}/logs`, query),
      scan: (bridgeId: string) => post<Ok>(`/bridge/bridges/${bridgeId}/scan`),
    },
    govee: {
      connect: (input: SetGoveeKeyInput) => put<GoveeImport>('/govee', input),
      disconnect: () => del<Ok>('/govee'),
      refresh: () => post<Ok>('/govee/refresh'),
    },
    admin: {
      users: (query: RawQuery<AdminUserQuery>) => get<AdminPage<AdminUser>>('/admin/users', query),
      collections: (query: RawQuery<AdminCollectionQuery>) => get<AdminPage<AdminCollection>>('/admin/collections', query),
      snakes: (query: RawQuery<AdminSnakeQuery>) => get<AdminPage<AdminSnake>>('/admin/snakes', query),
      devices: (query: RawQuery<AdminDeviceQuery>) => get<AdminPage<AdminDevice>>('/admin/devices', query),
      species: () => get<string[]>('/admin/species'),
      name: (kind: AdminNameKind, id: string) => get<AdminRef>(`/admin/names/${kind}/${id}`),
      user: (userId: string) => get<AdminUserDetail>(`/admin/users/${userId}`),
      createUser: (input: AdminUserInput) => post<Created>('/admin/users', input),
      updateUser: (userId: string, input: AdminUserInput) => put<Ok>(`/admin/users/${userId}`, input),
      removeUser: (userId: string) => del<Ok>(`/admin/users/${userId}`),
      setAdmin: (userId: string, input: AdminFlagInput) => put<Ok>(`/admin/users/${userId}/admin`, input),
      setDisabled: (userId: string, input: AdminFlagInput) => put<Ok>(`/admin/users/${userId}/disabled`, input),
      signOutUser: (userId: string) => post<Ok>(`/admin/users/${userId}/sign-out`),
      sendPasswordEmail: (userId: string) => post<Ok>(`/admin/users/${userId}/password-email`),
      loginAs: (userId: string) => post<LoginAsResponse>(`/admin/users/${userId}/login`),
      jobs: () => get<Job[]>('/admin/jobs'),
      jobRuns: (jobKey: string, query: RawQuery<JobRunQuery>) => get<JobRunPage>(`/admin/jobs/${jobKey}/runs`, query),
      runJob: (jobKey: string) => post<Created>(`/admin/jobs/${jobKey}/run`),
    },
  };
}
