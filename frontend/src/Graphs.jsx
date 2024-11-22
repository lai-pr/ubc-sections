import {useEffect, useRef, useState} from 'react';
import {Chart} from 'chart.js/auto';
import {Card, Space, Button, message} from 'antd';
import {LeftOutlined, RightOutlined} from '@ant-design/icons';
import PropTypes from "prop-types";

function Graphs({selectedID}) {
	const [activeGraphIndex, setActiveGraphIndex] = useState(0);

	const chartRefs = {
		coursesVDept: useRef(null),
		studentsVDept: useRef(null),
		avgVYear: useRef(null),
		sectionsVCourses: useRef(null)
	};

	const chartInstances = {
		coursesVDept: useRef(null),
		studentsVDept: useRef(null),
		avgVYear: useRef(null),
		sectionsVCourses: useRef(null)
	};

	const graphs = ["avgVYear", "studentsVDept"];

	useEffect(() => {
		if (selectedID) {
			fetchDataAndCreateGraph();
		}

		return () => {
			Object.values(chartInstances).forEach(instance => {
				if (instance.current) {
					instance.current.destroy();
					instance.current = null;
				}
			});
		};
	}, [selectedID]);

	const getResponse = async function(query) {
		return await fetch("http://localhost:4321/query", {
			method: "POST",
			headers: {
				"Content-Type": "application/json"
			},
			body: JSON.stringify(query)
		});
	};

	const fetchDataAndCreateGraph = async () => {
		try {
			const avgVYearResponse = await getResponse({
				"WHERE": {},
				"OPTIONS": {
					"COLUMNS": [`${selectedID}_year`, "overallAvg"],
					"ORDER": `${selectedID}_year`
				},
				"TRANSFORMATIONS": {
					"GROUP": [`${selectedID}_year`],
					"APPLY": [{
						"overallAvg": {
							"AVG": `${selectedID}_avg`
						}
					}]
				}
			});

			const jsonAvgVYearResponse = await avgVYearResponse.json();

			const studentsVDeptResponse = await getResponse({
				"WHERE": {},
				"OPTIONS": {
					"COLUMNS": [`${selectedID}_dept`, "passSum", "failSum", "auditSum"],
					"ORDER": `${selectedID}_dept`
				},
				"TRANSFORMATIONS": {
					"GROUP": [`${selectedID}_dept`],
					"APPLY": [{
						"passSum": {
							"SUM": `${selectedID}_pass`
						}
					}, {
						"failSum": {
							"SUM": `${selectedID}_fail`
						}
					}, {
						"auditSum": {
							"SUM": `${selectedID}_audit`
						}
					}]
				}
			});
			const jsonStudentsVDeptResponse = await studentsVDeptResponse.json();

			if (!studentsVDeptResponse.ok || !avgVYearResponse.ok) {
				message.error("Something went wrong while fetching data to display graphs");
			} else {
				const result = [];
				for (const obj of jsonStudentsVDeptResponse.result) {
					result.push({
						[`${selectedID}_dept`]: obj[`${selectedID}_dept`],
						"totalRegistrations": Number(obj["passSum"]) + Number(obj["failSum"]) + Number(obj["auditSum"])
					});
				}
				createAvgVYearChart(jsonAvgVYearResponse.result);
				createStudentsVDeptGraph(result);
			}
		} catch (err) {
			message.error(err.toString());
		}
	};

	const createGraph = (type, ctx, data, x, y, title, onClick = null) => {
		return new Chart(ctx, {
			type: type,
			data: {
				labels: data.map(d => d[x]),
				datasets: [{
					data: data.map(d => d[y]),
					backgroundColor: [
						'rgba(255, 99, 132, 0.2)',
						'rgba(255, 159, 64, 0.2)',
						'rgba(255, 205, 86, 0.2)',
						'rgba(75, 192, 192, 0.2)',
						'rgba(54, 162, 235, 0.2)',
						'rgba(153, 102, 255, 0.2)',
						'rgba(201, 203, 207, 0.2)'
					],
					borderColor: [
						'rgb(255, 99, 132)',
						'rgb(255, 159, 64)',
						'rgb(255, 205, 86)',
						'rgb(75, 192, 192)',
						'rgb(54, 162, 235)',
						'rgb(153, 102, 255)',
						'rgb(201, 203, 207)'
					],
					borderWidth: 1
				}]
			},
			options: {
				onClick: onClick,
				plugins: {
					title: {
						display: true,
						text: title,
						font: {
							size: 25,
							weight: "bold"
						},
						padding: {
							top: 30,
							bottom: 50
						}
					},
					legend: {
						display: false
					}
				},
				layout: {
					padding: {
						bottom: 30
					}
				},
				scales: {
					x: {
						ticks: {
							font: {
								size: 14
							}
						}
					},
					y: {
						beginAtZero: type === "bar"
					}
				}
			}
		});
	};

	const createAvgVYearChart = (data) => {
		const ctx = chartRefs.avgVYear.current.getContext('2d');
		if (chartInstances.avgVYear.current) {
			chartInstances.avgVYear.current.destroy();
		}
		chartInstances.avgVYear.current = createGraph("line", ctx, data,
			`${selectedID}_year`, "overallAvg", "Overall Average Trend Across The Years");
	};

	const createStudentsVDeptGraph = (data) => {
		const ctx = chartRefs.studentsVDept.current.getContext('2d');
		if (chartInstances.studentsVDept.current) {
			chartInstances.studentsVDept.current.destroy();
		}
		chartInstances.studentsVDept.current = createGraph("bar", ctx, data,
			`${selectedID}_dept`, "totalRegistrations", "Total Registrations Across Departments");
	};

	const handleNext = () => {
		setActiveGraphIndex((prev) => (prev + 1) % graphs.length);
	};

	const handlePrevious = () => {
		setActiveGraphIndex((prev) => (prev - 1 + graphs.length) % graphs.length);
	};


	return (
		<Space direction="vertical" size={32} style={{width: '100%', display: 'flex'}}>
			<Card>
				<div style={{display: 'flex', alignItems: 'center', minHeight: '400px', position: 'relative'}}>
					<Button
						type="primary"
						icon={<LeftOutlined />}
						onClick={handlePrevious}
					/>
					<div style={{width: '100%', padding: '0 40px'}}>
						{graphs.map((graph, i) => (
							<div key={graph} style={{display: activeGraphIndex === i ? 'block' : 'none'}}>
								<canvas ref={chartRefs[graph]} />
							</div>
						))}
					</div>
					<Button
						type="primary"
						icon={<RightOutlined />}
						onClick={handleNext}
					/>
				</div>
			</Card>
		</Space>
	);
}

Graphs.propTypes = {
	selectedID: PropTypes.string.isRequired
};

export default Graphs;
