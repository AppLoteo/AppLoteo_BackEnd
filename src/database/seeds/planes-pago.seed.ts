import { DataSource } from "typeorm";
import { PlanPago } from "../../modules/plan/entities/plan.entity.js";

export async function seedPlanesPago(dataSource: DataSource) {
  const repository = dataSource.getRepository(PlanPago);

  const planes = [
    {
      nombre: "contado",
      cantidadCuotas: 0,
      interes: 0,
      bonificaciones: 0,
    },
    {
      nombre: "plan24+Cancelación",
      cantidadCuotas: 24,
      interes: 0,
      bonificaciones: 0,
    },
    {
      nombre: "plan60",
      cantidadCuotas: 60,
      interes: 0,
      bonificaciones: 0,
    },
    {
      nombre: "plan120",
      cantidadCuotas: 120,
      interes: 0,
      bonificaciones: 0,
    },
  ];

  for (const plan of planes) {
    const existente = await repository.findOne({
      where: { nombre: plan.nombre },
      withDeleted: true,
    });

    if (existente) {
      if (existente.deletedAt) {
        await repository.restore(existente.id);
      }

      await repository.update(existente.id, plan);
    } else {
      const nuevoPlan = repository.create(plan);
      await repository.save(nuevoPlan);
    }
  }

  console.log("Seed de planes de pago ejecutado correctamente");
}
