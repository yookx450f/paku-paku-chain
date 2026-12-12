import Matter from 'matter-js'
import { BOX_WIDTH, BOX_HEIGHT, PHYSICS } from './constants'

const { Engine, Bodies, Body, Composite, Events } = Matter

export interface AnimalBody {
  body: Matter.Body
  radius: number
  color: string
  name: string
}

/**
 * Matter.js の世界を作る。
 * 座標はゲーム内単位（箱の幅=100）。箱の内壁が x=0..BOX_WIDTH、
 * 床が y=BOX_HEIGHT、上は開いている。
 */
export function createWorld() {
  const engine = Engine.create()
  engine.gravity.y = PHYSICS.gravityY

  const t = PHYSICS.wallThickness
  const wallOptions: Matter.IChamferableBodyDefinition = {
    isStatic: true,
    friction: PHYSICS.friction,
    frictionStatic: PHYSICS.frictionStatic,
    restitution: PHYSICS.restitution,
  }

  // 床・左壁・右壁（上は開ける）
  const floor = Bodies.rectangle(
    BOX_WIDTH / 2,
    BOX_HEIGHT + t / 2,
    BOX_WIDTH + t * 2,
    t,
    wallOptions,
  )
  const leftWall = Bodies.rectangle(
    -t / 2,
    BOX_HEIGHT / 2,
    t,
    BOX_HEIGHT * 2,
    wallOptions,
  )
  const rightWall = Bodies.rectangle(
    BOX_WIDTH + t / 2,
    BOX_HEIGHT / 2,
    t,
    BOX_HEIGHT * 2,
    wallOptions,
  )

  Composite.add(engine.world, [floor, leftWall, rightWall])

  return { engine, floor, leftWall, rightWall }
}

/** 動物の丸を作る。落下位置 x、半径 radius。 */
export function createAnimal(
  x: number,
  radius: number,
  color: string,
  name: string,
): AnimalBody {
  const body = Bodies.circle(x, radius + 1, radius, {
    friction: PHYSICS.friction,
    frictionStatic: PHYSICS.frictionStatic,
    frictionAir: PHYSICS.frictionAir,
    restitution: PHYSICS.restitution,
    density: PHYSICS.density,
  })
  return { body, radius, color, name }
}

/**
 * 毎フレーム、速度と角速度を上限内にクランプする。
 * 高速での壁すり抜け・吹き飛びを防ぐ。
 */
export function clampVelocities(engine: Matter.Engine) {
  const bodies = Composite.allBodies(engine.world)
  for (const body of bodies) {
    if (body.isStatic) continue
    const speed = Math.hypot(body.velocity.x, body.velocity.y)
    if (speed > PHYSICS.maxSpeed) {
      const scale = PHYSICS.maxSpeed / speed
      Body.setVelocity(body, {
        x: body.velocity.x * scale,
        y: body.velocity.y * scale,
      })
    }
    if (Math.abs(body.angularVelocity) > PHYSICS.maxAngularSpeed) {
      Body.setAngularVelocity(
        body,
        Math.sign(body.angularVelocity) * PHYSICS.maxAngularSpeed,
      )
    }
  }
}

/** 箱の外（または床の下）に抜けた図形を消す保険。 */
export function removeEscapedBodies(engine: Matter.Engine) {
  const bodies = Composite.allBodies(engine.world)
  for (const body of bodies) {
    if (body.isStatic) continue
    const { x, y } = body.position
    if (y > BOX_HEIGHT + 200 || x < -200 || x > BOX_WIDTH + 200) {
      Composite.remove(engine.world, body)
    }
  }
}

export { Engine, Composite, Events }