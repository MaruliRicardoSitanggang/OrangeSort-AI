
import { getJakartaDate } from "../services/detectionService";

export function summarizeDetections(records) {
  const qualityData = [
    {
      name: "Matang",
      key: "matang",
      value: 0,
      color: "#f97316",
    },
    {
      name: "Setengah Matang",
      key: "setengah",
      value: 0,
      color: "#ca8a04",
    },
    {
      name: "Mentah",
      key: "mentah",
      value: 0,
      color: "#16a34a",
    },
    {
      name: "Busuk",
      key: "busuk",
      value: 0,
      color: "#dc2626",
    },
  ];

  const today = getJakartaDate(new Date());

  const weeklyData = Array.from(
    { length: 7 },
    (_, index) => {
      const date = new Date(`${today}T00:00:00Z`);

      date.setUTCDate(
        date.getUTCDate() - (6 - index)
      );

      return {
        hari: date.toLocaleDateString("id-ID", {
          weekday: "short",
          day: "numeric",
          month: "numeric",
          timeZone: "UTC",
        }),

        date: date.toISOString().slice(0, 10),

        matang: 0,
        setengah: 0,
        mentah: 0,
        busuk: 0,
      };
    }
  );

  records.forEach((item) => {
    const quality = qualityData.find(
      (entry) => entry.name === item.kategori
    );

    if (quality) {
      quality.value++;
    }

    const day = weeklyData.find(
      (entry) => entry.date === item.date
    );

    if (day && quality) {
      day[quality.key]++;
    }
  });

  return {
    total: records.length,
    qualityData,
    weeklyData,
  };
}
