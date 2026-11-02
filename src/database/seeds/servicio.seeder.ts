import { DataSource } from "typeorm";
import { Servicio } from "../../modules/servicio/entities/servicio.entity.js";

export async function seedServicios(dataSource: DataSource): Promise<Servicio[]> {
  const repo = dataSource.getRepository(Servicio);

  const serviciosData = [
    { nombre: "Agua Corriente"},
    { nombre: "Luz Eléctrica"},
    { nombre: "Gas Natural"},
    { nombre: "Red Cloacal"},
    { nombre: "Alumbrado Público"},
    { nombre: "Internet / Fibra Óptica"},
    { nombre: "Asfalto"},
  ];

  const servicios: Servicio[] = [];
  for (const data of serviciosData) {
    let servicio = await repo.findOneBy({ nombre: data.nombre });
    if (!servicio) {
      servicio = await repo.save(repo.create(data));
    }
    servicios.push(servicio);
  }

  return servicios;
}