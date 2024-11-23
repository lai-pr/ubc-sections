import { useEffect, useRef, useState } from "react";
import { Card, Input, Button, Radio, Space, Typography, message } from "antd";
import { UploadOutlined, DeleteOutlined, DatabaseOutlined } from "@ant-design/icons";
import Graphs from "./Graphs.jsx";

function App() {
	const [file, setFile] = useState(null);
	const [uploadFileName, setUploadFileName] = useState("");
	const [isSubmitting, setIsSubmitting] = useState(false);
	const fileInputRef = useRef(null);
	const [datasets, setDatasets] = useState([]);
	const [selectedId, setSelectedId] = useState(null);

	useEffect(() => {
		getAllDatasets();
	}, []);

	const getAllDatasets = async () => {
		try {
			const response = await fetch("http://localhost:4321/datasets",
				{
					method: "GET"
				});
			const jsonResponse = await response.json();
			setDatasets(jsonResponse.result);
		} catch (err) {
			console.log(err);
		}
	}

	const handleIDSelect = (id) => {
		setSelectedId(selectedId !== id ? id : null);
	}

	const handleFileChange = (e) => {
		const uploadedFile = e.target.files[0];
		if (uploadedFile) {
			setFile(uploadedFile);
		}
	}

	const handleFileRemoval = async (e, datasetID) => {
		e.preventDefault();
		setIsSubmitting(true);
		try {
			const response = await fetch(`http://localhost:4321/dataset/${datasetID}`,
				{
					method: "DELETE"
				});
			const jsonResponse = await response.json();
			if (!response.ok) {
				message.error(jsonResponse.error);
			} else {
				setSelectedId(null);
				await getAllDatasets();
				message.success('Dataset removed successfully');
			}
		} catch (err) {
			console.error(`Server not running: ${err}`);
		}
		setIsSubmitting(false);
	}

	const handleFileUpload = async (e) => {
		e.preventDefault();
		setIsSubmitting(true);
		if (file && uploadFileName) {
			try {
				const response = await fetch(`http://localhost:4321/dataset/${uploadFileName}/sections`,
					{
						method: "PUT",
						headers: {
							"Content-Type": "application/x-zip-compressed"
						},
						body: file
					});
				const jsonResponse = await response.json();
				if (!response.ok) {
					message.error(jsonResponse.error);
				} else {
					setSelectedId(uploadFileName);
					await getAllDatasets();
					message.success('Dataset uploaded successfully');
				}
			} catch (err) {
				message.error(`Server not running: ${err}`);
			}
		} else {
			message.warning("missing file or file name");
		}
		setFile(null);
		if (fileInputRef.current) {
			fileInputRef.current.value = "";
		}
		setUploadFileName("");
		setIsSubmitting(false);
	}

	return (
		<div style={{padding: "50px"}}>
			<div style={{display: "flex", gap: "50px"}}>
				<Space direction="vertical" size={32} style={{display: 'flex', width: '320px', flexShrink: 0}}>
					<Card
						title={
							<Space>
								<DatabaseOutlined/>
								<span>Available Datasets</span>
							</Space>
						}
						size="small"
						styles={{body: {padding: '24px'}}}
					>
						{datasets.length === 0 ? (
							<Typography.Text type="secondary">No datasets available</Typography.Text>
						) : (
							<Radio.Group value={selectedId} onChange={(e) => handleIDSelect(e.target.value)}
										 style={{width: '100%'}}>
								<Space direction="vertical" size={20} style={{width: '100%'}}>
									{[...datasets].reverse().map((dataset) => (
										<div key={dataset.id} style={{
											display: 'flex',
											alignItems: 'center',
											width: '100%',
											justifyContent: 'space-between'
										}}>
											<Radio value={dataset.id}>
												<Space direction="vertical" size={4}>
													<span>{dataset.id}</span>
													<Typography.Text type="secondary">
														{dataset.numRows} rows
													</Typography.Text>
												</Space>
											</Radio>
											<div style={{marginLeft: 'auto'}}>
												<Button
													type="text"
													danger
													icon={<DeleteOutlined/>}
													onClick={(e) => handleFileRemoval(e, dataset.id)}
													loading={isSubmitting}
												/>
											</div>
										</div>
									))}
								</Space>
							</Radio.Group>
						)}
					</Card>

					<Card
						title={
							<Space>
								<UploadOutlined/>
								<span>Add Dataset</span>
							</Space>
						}
						size="small"
						styles={{body: {padding: '24px'}}}
					>
						<form onSubmit={handleFileUpload}>
							<Space direction="vertical" size={20} style={{width: '100%'}}>
								<Input
									placeholder="Dataset ID"
									value={uploadFileName}
									onChange={(e) => setUploadFileName(e.target.value)}
									required
									size="middle"
									style={{height: '40px'}}
								/>
								<div style={{display: 'flex', flexDirection: 'column', gap: '8px'}}>
									<input
										type="file"
										onChange={handleFileChange}
										ref={fileInputRef}
										required
										style={{
											paddingTop: '4px',
											paddingBottom: '4px',
										}}
									/>
								</div>
								<Button
									type="primary"
									htmlType="submit"
									loading={isSubmitting}
									block
									size="large"
									style={{
										height: '44px',
										marginTop: '8px'
									}}
								>
									Upload Dataset
								</Button>
							</Space>
						</form>
					</Card>
				</Space>
				{selectedId && (
					<div style={{flex: 1, minWidth: 0}}>
						<Graphs selectedID={selectedId}/>
					</div>
				)}
			</div>
		</div>
	);
}

export default App;
