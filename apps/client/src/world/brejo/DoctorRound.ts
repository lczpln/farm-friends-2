import { doctorAt, type NpcBody } from '@ff2/shared'
import { ACUPUNCTURE_SHOW } from '../../constants/clinic'

const THERE_TILES = 0.1

/** Wilso's way round the stretcher and back. */
export class DoctorRound {
  private arrived?: () => void
  /** From setting out to a patient until he leaves them: he looks at nobody else. */
  isWithPatient = false

  constructor(private readonly doctor: NpcBody) {}

  /** Settles as he stands behind the patient. */
  toPatient(): Promise<void> {
    this.isWithPatient = true
    const { doctorPath } = ACUPUNCTURE_SHOW
    const beside = doctorPath[doctorPath.length - 1]!
    const { x, y } = this.doctor.state
    // He may be there already, with the patient before this one.
    const isThere = Math.hypot(x - beside.x, y - beside.y) < THERE_TILES
    this.doctor.setOff(isThere ? [] : doctorPath)
    return new Promise((arrived) => (this.arrived = arrived))
  }

  /** Back at his place at once, or on foot. */
  home(onFoot = false): void {
    this.arrived = undefined
    this.isWithPatient = false
    if (onFoot) this.doctor.setOff([...ACUPUNCTURE_SHOW.doctorPath.slice(0, -1).reverse(), doctorAt])
    else this.doctor.placeAt(doctorAt)
  }

  update(): void {
    if (!this.arrived || this.doctor.isOnTheWay) return
    this.doctor.face(ACUPUNCTURE_SHOW.bed.at)
    this.arrived()
    this.arrived = undefined
  }
}
