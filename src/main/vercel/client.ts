import type {
  VercelTeam,
  VercelProject,
  VercelEnvVar,
  VercelEnvVarInput,
  VercelCustomEnvironment,
  VercelProjectDetail
} from '@shared/types'

const BASE_URL = 'https://api.vercel.com'

export class VercelApiError extends Error {
  readonly status: number
  readonly code: string | undefined

  constructor(message: string, status: number, code?: string) {
    super(message)
    this.name = 'VercelApiError'
    this.status = status
    this.code = code
  }
}

interface VercelApiTeam {
  id: string
  name: string
  slug: string
}

interface VercelApiProject {
  id: string
  name: string
  framework: string | null
}

interface VercelApiCustomEnvironment {
  id: string
  name: string
  description?: string
}

interface VercelApiEnvVar {
  id: string
  key: string
  value: string
  type: string
  target: string[]
  customEnvironmentIds?: string[]
}

function buildUrl(path: string, params?: Record<string, string>): string {
  const url = new URL(`${BASE_URL}${path}`)
  if (params) {
    for (const [key, value] of Object.entries(params)) {
      url.searchParams.set(key, value)
    }
  }
  return url.toString()
}

async function request<T>(
  method: string,
  path: string,
  token: string,
  options?: { query?: Record<string, string>; body?: unknown }
): Promise<T> {
  const url = buildUrl(path, options?.query)
  const headers: Record<string, string> = {
    Authorization: `Bearer ${token}`,
    'Content-Type': 'application/json'
  }

  const res = await fetch(url, {
    method,
    headers,
    body: options?.body ? JSON.stringify(options.body) : undefined
  })

  if (!res.ok) {
    let message = `Vercel API error: ${res.status} ${res.statusText}`
    let code: string | undefined
    try {
      const errorBody = await res.json()
      if (errorBody?.error?.message) message = errorBody.error.message
      if (errorBody?.error?.code) code = errorBody.error.code
    } catch {
      // ignore JSON parse errors
    }
    throw new VercelApiError(message, res.status, code)
  }

  // 204 No Content
  if (res.status === 204) {
    return undefined as T
  }

  return res.json() as Promise<T>
}

function mapTeam(team: VercelApiTeam): VercelTeam {
  return { id: team.id, name: team.name, slug: team.slug }
}

function mapProject(project: VercelApiProject): VercelProject {
  return { id: project.id, name: project.name, framework: project.framework ?? null }
}

function mapEnvVar(envVar: VercelApiEnvVar): VercelEnvVar {
  return {
    id: envVar.id,
    key: envVar.key,
    value: envVar.value,
    type: envVar.type as VercelEnvVar['type'],
    target: envVar.target as VercelEnvVar['target'],
    customEnvironmentIds: envVar.customEnvironmentIds
  }
}

function mapCustomEnvironment(env: VercelApiCustomEnvironment): VercelCustomEnvironment {
  return { id: env.id, name: env.name, description: env.description }
}

export async function listTeams(token: string): Promise<VercelTeam[]> {
  const data = await request<{ teams: VercelApiTeam[] }>('GET', '/v2/teams', token)
  return (data.teams ?? []).map(mapTeam)
}

export async function listProjects(token: string, teamId: string): Promise<VercelProject[]> {
  const data = await request<{ projects: VercelApiProject[] }>(
    'GET',
    '/v9/projects',
    token,
    { query: { teamId } }
  )
  return (data.projects ?? []).map(mapProject)
}

export async function getProjectDetail(
  token: string,
  projectId: string,
  teamId: string
): Promise<VercelProjectDetail> {
  const data = await request<{ id: string; name: string; framework: string | null; customEnvironments?: VercelApiCustomEnvironment[] }>(
    'GET',
    `/v9/projects/${projectId}`,
    token,
    { query: { teamId } }
  )
  return {
    project: mapProject({ id: data.id, name: data.name, framework: data.framework }),
    customEnvironments: (data.customEnvironments ?? []).map(mapCustomEnvironment)
  }
}

export async function listEnvVars(
  token: string,
  projectId: string,
  teamId: string
): Promise<VercelEnvVar[]> {
  const data = await request<{ envs: VercelApiEnvVar[] }>(
    'GET',
    `/v10/projects/${projectId}/env`,
    token,
    { query: { teamId } }
  )
  return (data.envs ?? []).map(mapEnvVar)
}

export async function createEnvVar(
  token: string,
  projectId: string,
  teamId: string,
  input: VercelEnvVarInput
): Promise<VercelEnvVar> {
  const body: Record<string, unknown> = {
    key: input.key,
    value: input.value,
    type: input.type,
    target: input.target
  }
  if (input.customEnvironmentIds && input.customEnvironmentIds.length > 0) {
    body.customEnvironmentIds = input.customEnvironmentIds
  }

  const data = await request<VercelApiEnvVar>(
    'POST',
    `/v10/projects/${projectId}/env`,
    token,
    { query: { teamId }, body }
  )
  return mapEnvVar(data)
}

export async function updateEnvVar(
  token: string,
  projectId: string,
  teamId: string,
  envId: string,
  input: VercelEnvVarInput
): Promise<VercelEnvVar> {
  const body: Record<string, unknown> = {
    key: input.key,
    value: input.value,
    type: input.type,
    target: input.target
  }
  if (input.customEnvironmentIds && input.customEnvironmentIds.length > 0) {
    body.customEnvironmentIds = input.customEnvironmentIds
  }

  const data = await request<VercelApiEnvVar>(
    'PATCH',
    `/v10/projects/${projectId}/env/${envId}`,
    token,
    { query: { teamId }, body }
  )
  return mapEnvVar(data)
}

export async function deleteEnvVar(
  token: string,
  projectId: string,
  teamId: string,
  envId: string
): Promise<void> {
  await request<void>(
    'DELETE',
    `/v10/projects/${projectId}/env/${envId}`,
    token,
    { query: { teamId } }
  )
}
