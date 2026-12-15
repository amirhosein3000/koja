export type Pair = { deposit: number; rent: number }
export type Facts = {
  offers?: Pair[]
  minDeposit?: number
  maxDeposit?: number
  blocked?: boolean
  roomConflict?: boolean
  tandem?: boolean
  evidence?: string
}
export type Listing = Pair &
  Facts & {
    id: string
    hood: string
    lat: number
    lon: number
    area: number
    rooms: number | null
    floor: number | null
    year: number
    elevator: boolean
    parking: boolean
    storage: boolean
    convertible: boolean
    expected?: number
  }
export type Match = {
  kind: 'direct' | 'explicit' | 'estimate' | 'excluded'
  pair: Pair | null
  reason: string
}
