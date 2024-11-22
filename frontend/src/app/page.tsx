"use client";

import React, { useState, useEffect } from 'react';

const FileUpload: React.FC = () => {
  const [file, setFile] = useState<File | null>(null);
  const [uploadStatus, setUploadStatus] = useState<string>('');
  const [datasetName, setDatasetName] = useState<string>('');
  const [datasets, setDatasets] = useState<{ id: string, numRows: number }[]>([]);

  // Helper function to handle API responses
  const handleApiResponse = (response: Response, successMessage: string, errorMessage: string) => {
    if (response.ok) {
      setUploadStatus(successMessage);
    } else {
      setUploadStatus(errorMessage);
    }
  };

  // Fetch datasets from the backend
  useEffect(() => {
    const fetchDatasets = async (): Promise<void> => {
      try {
        const response = await fetch('http://localhost:4321/datasets');
        const data = await response.json();
        if (response.ok) {
          setDatasets(data.result || []);
        } else {
          handleApiResponse(response, '', 'Error fetching datasets.');
        }
      } catch (error) {
        setUploadStatus(`Error: ${error instanceof Error ? error.message : 'Unknown error'}`);
      }
    };

    fetchDatasets();
  }, []);

  const handleFileChange = (event: React.ChangeEvent<HTMLInputElement>): void => {
    const selectedFile = event.target.files?.[0];
    if (selectedFile && selectedFile.type === 'application/zip') {
      setFile(selectedFile);
      setUploadStatus('');
    } else {
      setUploadStatus('Please select a valid .zip file.');
    }
  };

  const handleFileUpload = async (): Promise<void> => {
    if (!file) {
      setUploadStatus('No file selected.');
      return;
    }

    const formData = new FormData();
    formData.append('file', file);

    try {
      const datasetKind = 'sections';
      const apiUrl = `http://localhost:4321/dataset/${datasetName}/${datasetKind}`; // Static kind 'sections'
      console.log(apiUrl)
      const response = await fetch(apiUrl, {
        method: 'PUT',
        body: file,
        headers: {
          'Content-Type': 'application/octet-stream',
        },
      });
      handleApiResponse(response, 'File uploaded successfully.', 'Error uploading file.');
      try {
        const response = await fetch('http://localhost:4321/datasets');
        const data = await response.json();
        if (response.ok) {
          setDatasets(data.result || []);
        } else {
          handleApiResponse(response, '', 'Error fetching datasets.');
        }
      } catch (error) {
        setUploadStatus(`Error: ${error instanceof Error ? error.message : 'Unknown error'}`);
      }
    } catch (error) {
      setUploadStatus(`Error: ${error instanceof Error ? error.message : 'Unknown error'}`);
    }
  };

  const handleDeleteDataset = async (datasetId: string): Promise<void> => {
    try {
      const response = await fetch(`http://localhost:4321/dataset/${datasetId}`, {
        method: 'DELETE',
      });
      if (response.ok) {
        setDatasets(datasets.filter((dataset) => dataset.id !== datasetId));
        setUploadStatus('Dataset deleted successfully.');
      } else {
        handleApiResponse(response, '', 'Error deleting dataset.');
      }
    } catch (error) {
      setUploadStatus(`Error: ${error instanceof Error ? error.message : 'Unknown error'}`);
    }
  };

  return (
    <div style={{ padding: '40px', maxWidth: 500 }}>
      {/* Available Datasets Section */}
      <div className="mb-6 p-4 border border-gray-300 rounded-md shadow-md">
        <h3 className="text-xl font-semibold mb-3">Available Datasets</h3>
        {datasets.map((dataset) => (
          <div key={dataset.id} className="flex items-center mb-3">
            <label htmlFor={dataset.id} className="text-gray-700">{dataset.id} - {dataset.numRows} rows</label>
            <button
              onClick={() => handleDeleteDataset(dataset.id)}
              className="ml-4 text-red-500 hover:text-red-700"
            >
              Delete
            </button>
          </div>
        ))}
      </div>

      {/* Add Dataset Section */}
      <div className="p-4 border border-gray-300 rounded-md shadow-md">
        <h3 className="text-xl font-semibold mb-3">Add Dataset</h3>
        <input
          type="text"
          value={datasetName}
          onChange={(e) => setDatasetName(e.target.value)}
          placeholder="Enter dataset name..."
          className="appearance-none block w-full text-gray-700 border border-gray-200 rounded py-3 px-4 mb-4 leading-tight focus:outline-none focus:bg-white"
        />

        <input
          type="file"
          accept=".zip"
          onChange={handleFileChange}
          className="w-full mb-4"
        />

        <button
          onClick={
            handleFileUpload
            }
          className="bg-blue-500 hover:bg-blue-700 text-white font-bold py-2 px-4 rounded w-full"
        >
          Upload
        </button>
      </div>
      {uploadStatus && <p className="mt-4">{uploadStatus}</p>}
    </div>
  );
};

export default FileUpload;
