// pages/FinancialReport.jsx (updated with PDF generation)
import React, { useState, useEffect, useRef } from 'react';
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer } from 'recharts';
import api from '../api/api';
import { PDFDocument, rgb } from 'pdf-lib';
import { saveAs } from 'file-saver';

const FinancialReport = () => {
  const [data, setData] = useState({
    monthlyData: [],
    totalOrders: 0,
    totalRevenue: 0,
    averageOrderValue: 0,
  });
  const [timeRange, setTimeRange] = useState('monthly');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [generating, setGenerating] = useState(false);
  const [generatingPdf, setGeneratingPdf] = useState(false);

  useEffect(() => {
    // On initial load, fetch with default parameters
    fetchReportData();
  }, []);

  const fetchReportData = async (params = {}) => {
    setLoading(true);
    setError('');
    
    try {
      // Build query parameters
      const queryParams = new URLSearchParams();
      
      if (params.timeRange || timeRange) {
        queryParams.append('timeRange', params.timeRange || timeRange);
      }
      
      if (params.startDate || startDate) {
        queryParams.append('startDate', params.startDate || startDate);
      }
      
      if (params.endDate || endDate) {
        queryParams.append('endDate', params.endDate || endDate);
      }
      
      const response = await api.get(`/reports/financial?${queryParams.toString()}`);
      
      // Check if we have valid data
      if (response.data && Array.isArray(response.data.monthlyData)) {
        setData(response.data);
      } else {
        setError('Invalid report data received from server');
      }
    } catch (err) {
      console.error('Failed to fetch report data', err);
      setError(err.response?.data?.message || 'Failed to fetch report data. Please try again.');
    } finally {
      setLoading(false);
      setGenerating(false);
    }
  };

  const handleGenerateReport = () => {
    setGenerating(true);
    
    // Validate date range if both are provided
    if (startDate && endDate) {
      const start = new Date(startDate);
      const end = new Date(endDate);
      
      if (start > end) {
        setError('Start date cannot be after end date');
        setGenerating(false);
        return;
      }
    }
    
    // Call the API with current filters
    fetchReportData({
      timeRange,
      startDate,
      endDate
    });
  };

  // Format currency for display
  const formatCurrency = (value) => {
    return new Intl.NumberFormat('en-US', {
      style: 'currency',
      currency: 'USD'
    }).format(value);
  };

  // Generate PDF report using pdf-lib
  const generatePDF = async () => {
    setGeneratingPdf(true);
    setError('');
    
    try {
      // Create a new PDF document
      const pdfDoc = await PDFDocument.create();
      const page = pdfDoc.addPage([595.28, 841.89]); // A4 size
      
      const { width, height } = page.getSize();
      
      // Add title
      page.drawText('Financial Report', {
        x: width / 2 - 60,
        y: height - 50,
        size: 20,
        color: rgb(0.2, 0.2, 0.2)
      });
      
      // Add report parameters
      let reportParams = `Time Range: ${timeRange.charAt(0).toUpperCase() + timeRange.slice(1)}`;
      if (startDate) reportParams += ` | Start Date: ${startDate}`;
      if (endDate) reportParams += ` | End Date: ${endDate}`;
      
      page.drawText(reportParams, {
        x: width / 2 - (reportParams.length * 2.5),
        y: height - 80,
        size: 12,
        color: rgb(0.4, 0.4, 0.4)
      });
      
      // Add summary section header
      page.drawText('Summary', {
        x: 50,
        y: height - 120,
        size: 16,
        color: rgb(0.2, 0.2, 0.2)
      });
      
      // Add summary data
      page.drawText(`Total Orders: ${data.totalOrders}`, {
        x: 50,
        y: height - 150,
        size: 12,
        color: rgb(0.2, 0.2, 0.2)
      });
      
      page.drawText(`Total Revenue: ${formatCurrency(data.totalRevenue)}`, {
        x: 50,
        y: height - 175,
        size: 12,
        color: rgb(0.2, 0.2, 0.2)
      });
      
      page.drawText(`Average Order Value: ${formatCurrency(data.averageOrderValue)}`, {
        x: 50,
        y: height - 200,
        size: 12,
        color: rgb(0.2, 0.2, 0.2)
      });
      
      // Add detailed data section header
      page.drawText('Detailed Revenue Data', {
        x: 50,
        y: height - 240,
        size: 16,
        color: rgb(0.2, 0.2, 0.2)
      });
      
      if (data.monthlyData.length > 0) {
        // Create table headers
        page.drawText('Period', {
          x: 50,
          y: height - 270,
          size: 10,
          color: rgb(0.2, 0.2, 0.2)
        });
        
        page.drawText('Orders', {
          x: 200,
          y: height - 270,
          size: 10,
          color: rgb(0.2, 0.2, 0.2)
        });
        
        page.drawText('Revenue', {
          x: 300,
          y: height - 270,
          size: 10,
          color: rgb(0.2, 0.2, 0.2)
        });
        
        page.drawText('Avg. Order Value', {
          x: 400,
          y: height - 270,
          size: 10,
          color: rgb(0.2, 0.2, 0.2)
        });
        
        // Draw a line under the headers
        page.drawLine({
          start: { x: 50, y: height - 280 },
          end: { x: 550, y: height - 280 },
          thickness: 1,
          color: rgb(0.2, 0.2, 0.2),
        });
        
        // Populate table rows
        let rowY = height - 310;
        const rowHeight = 25;
        
        // Limit the number of rows to fit on one page (roughly 15-18 rows)
        const maxRowsPerPage = 15;
        const dataToShow = data.monthlyData.slice(0, maxRowsPerPage);
        
        dataToShow.forEach((item, index) => {
          const avgOrderValue = item.orders > 0 ? formatCurrency(item.revenue / item.orders) : '$0.00';
          
          page.drawText(item.period, {
            x: 50,
            y: rowY,
            size: 10,
            color: rgb(0.2, 0.2, 0.2)
          });
          
          page.drawText(item.orders.toString(), {
            x: 200,
            y: rowY,
            size: 10,
            color: rgb(0.2, 0.2, 0.2)
          });
          
          page.drawText(formatCurrency(item.revenue), {
            x: 300,
            y: rowY,
            size: 10,
            color: rgb(0.2, 0.2, 0.2)
          });
          
          page.drawText(avgOrderValue, {
            x: 400,
            y: rowY,
            size: 10,
            color: rgb(0.2, 0.2, 0.2)
          });
          
          // Add a light gray line after each row
          if (index < dataToShow.length - 1) {
            page.drawLine({
              start: { x: 50, y: rowY - 10 },
              end: { x: 550, y: rowY - 10 },
              thickness: 0.5,
              color: rgb(0.8, 0.8, 0.8),
            });
          }
          
          rowY -= rowHeight;
        });
        
        // Add note if data was truncated
        if (data.monthlyData.length > maxRowsPerPage) {
          page.drawText(`Note: Showing ${maxRowsPerPage} of ${data.monthlyData.length} records.`, {
            x: 50,
            y: rowY - 10,
            size: 9,
            color: rgb(0.5, 0.5, 0.5)
          });
        }
        
        // Add generation timestamp at the bottom
        const now = new Date();
        const timestamp = `Generated on ${now.toLocaleDateString()} at ${now.toLocaleTimeString()}`;
        
        page.drawText(timestamp, {
          x: width - 250,
          y: 30,
          size: 9,
          color: rgb(0.6, 0.6, 0.6)
        });
      } else {
        page.drawText('No data available for the selected period.', {
          x: 50,
          y: height - 300,
          size: 12,
          color: rgb(0.5, 0.5, 0.5)
        });
      }
      
      // Serialize the PDF to bytes
      const pdfBytes = await pdfDoc.save();
      
      // Convert to Blob and save
      const blob = new Blob([pdfBytes], { type: 'application/pdf' });
      saveAs(blob, `Financial_Report_${timeRange}_${new Date().toISOString().split('T')[0]}.pdf`);
      
    } catch (err) {
      console.error('Failed to generate PDF', err);
      setError('Failed to generate PDF. Please try again.');
    } finally {
      setGeneratingPdf(false);
    }
  };

  return (
    <div className="max-w-7xl mx-auto">
      <h1 className="text-3xl font-bold text-gray-900 mb-6">Financial Report</h1>
      
      {/* Filter Section */}
      <div className="bg-white rounded-lg shadow p-6 mb-8">
        <h2 className="text-xl font-semibold mb-4">Report Filters</h2>
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              Time Range
            </label>
            <select
              value={timeRange}
              onChange={(e) => setTimeRange(e.target.value)}
              className="block w-full pl-3 pr-10 py-2 text-base border-gray-300 focus:outline-none focus:ring-primary focus:border-primary sm:text-sm rounded-md"
            >
              <option value="daily">Daily</option>
              <option value="weekly">Weekly</option>
              <option value="monthly">Monthly</option>
              <option value="yearly">Yearly</option>
            </select>
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              Start Date
            </label>
            <input
              type="date"
              value={startDate}
              onChange={(e) => setStartDate(e.target.value)}
              className="block w-full pl-3 pr-10 py-2 text-base border-gray-300 focus:outline-none focus:ring-primary focus:border-primary sm:text-sm rounded-md"
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              End Date
            </label>
            <input
              type="date"
              value={endDate}
              onChange={(e) => setEndDate(e.target.value)}
              className="block w-full pl-3 pr-10 py-2 text-base border-gray-300 focus:outline-none focus:ring-primary focus:border-primary sm:text-sm rounded-md"
            />
          </div>
          <div className="flex items-end">
            <button
              onClick={handleGenerateReport}
              disabled={generating}
              className="w-full px-4 py-2 border border-transparent rounded-md shadow-sm text-sm font-medium text-white bg-primary hover:bg-primary/90 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-primary disabled:opacity-50"
            >
              {generating ? 'Generating...' : 'Generate Report'}
            </button>
          </div>
        </div>
        
        {error && (
          <div className="mt-4 bg-red-50 border-l-4 border-red-400 p-4">
            <div className="flex">
              <div className="flex-shrink-0">
                <svg className="h-5 w-5 text-red-400" viewBox="0 0 20 20" fill="currentColor">
                  <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zM8.707 7.293a1 1 0 00-1.414 1.414L8.586 10l-1.293 1.293a1 1 0 101.414 1.414L10 11.414l1.293 1.293a1 1 0 001.414-1.414L11.414 10l1.293-1.293a1 1 0 00-1.414-1.414L10 8.586 8.707 7.293z" clipRule="evenodd" />
                </svg>
              </div>
              <div className="ml-3">
                <p className="text-sm text-red-700">{error}</p>
              </div>
            </div>
          </div>
        )}
      </div>

      {loading ? (
        <div className="text-center py-12">
          <svg className="animate-spin h-12 w-12 text-primary mx-auto" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
            <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
            <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
          </svg>
          <p className="mt-4 text-lg text-gray-600">Loading report data...</p>
        </div>
      ) : (
        <>
          {/* Summary Cards */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-8">
            <div className="bg-white rounded-lg shadow p-6">
              <h3 className="text-sm font-medium text-gray-500">Total Orders</h3>
              <p className="text-3xl font-bold text-gray-900">{data.totalOrders}</p>
            </div>
            <div className="bg-white rounded-lg shadow p-6">
              <h3 className="text-sm font-medium text-gray-500">Total Revenue</h3>
              <p className="text-3xl font-bold text-gray-900">{formatCurrency(data.totalRevenue)}</p>
            </div>
            <div className="bg-white rounded-lg shadow p-6">
              <h3 className="text-sm font-medium text-gray-500">Average Order Value</h3>
              <p className="text-3xl font-bold text-gray-900">{formatCurrency(data.averageOrderValue)}</p>
            </div>
          </div>

          {/* PDF Generation Button */}
          {data.monthlyData.length > 0 && (
            <div className="mb-8 flex justify-end">
              <button
                onClick={generatePDF}
                disabled={generatingPdf}
                className="inline-flex items-center px-4 py-2 border border-transparent rounded-md shadow-sm text-sm font-medium text-white bg-green-600 hover:bg-green-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-green-500 disabled:opacity-50"
                title="Download PDF report of the financial data"
              >
                {generatingPdf ? (
                  <>
                    <svg className="animate-spin -ml-1 mr-2 h-4 w-4 text-white" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
                      <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                      <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                    </svg>
                    Generating PDF...
                  </>
                ) : (
                  <>
                    <svg className="-ml-1 mr-2 h-5 w-5" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 10v6m0 0l-3-3m3 3l3-3m2 8H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
                    </svg>
                    Download PDF Report
                  </>
                )}
              </button>
            </div>
          )}

          {/* Chart */}
          {data.monthlyData.length > 0 ? (
            <div className="bg-white rounded-lg shadow p-6 mb-8">
              <h2 className="text-lg font-medium text-gray-900 mb-4">Revenue & Orders</h2>
              <div className="h-96">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={data.monthlyData}>
                    <CartesianGrid strokeDasharray="3 3" />
                    <XAxis dataKey="period" />
                    <YAxis yAxisId="left" orientation="left" stroke="#4A6FA5" />
                    <YAxis yAxisId="right" orientation="right" stroke="#FF7F50" />
                    <Tooltip formatter={(value, name) => name === 'Revenue ($)' ? formatCurrency(value) : value} />
                    <Legend />
                    <Bar yAxisId="left" dataKey="orders" fill="#4A6FA5" name="Orders" />
                    <Bar yAxisId="right" dataKey="revenue" fill="#FF7F50" name="Revenue ($)" />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>
          ) : (
            <div className="bg-white rounded-lg shadow p-6 mb-8 text-center">
              <h2 className="text-lg font-medium text-gray-900 mb-4">Revenue & Orders</h2>
              <p className="text-gray-500 py-12">No data available for the selected period.</p>
            </div>
          )}

          {/* Data Table */}
          <div className="bg-white rounded-lg shadow overflow-hidden">
            <div className="px-6 py-4 border-b border-gray-200">
              <h2 className="text-lg font-medium text-gray-900">Detailed Revenue Data</h2>
            </div>
            
            {data.monthlyData.length > 0 ? (
              <div className="overflow-x-auto">
                <table className="min-w-full divide-y divide-gray-200">
                  <thead className="bg-gray-50">
                    <tr>
                      <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Period</th>
                      <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Orders</th>
                      <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Revenue</th>
                      <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Avg. Order Value</th>
                    </tr>
                  </thead>
                  <tbody className="bg-white divide-y divide-gray-200">
                    {data.monthlyData.map((item, index) => (
                      <tr key={index}>
                        <td className="px-6 py-4 whitespace-nowrap text-sm font-medium text-gray-900">{item.period}</td>
                        <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">{item.orders}</td>
                        <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-900">{formatCurrency(item.revenue)}</td>
                        <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">
                          {item.orders > 0 ? formatCurrency(item.revenue / item.orders) : '$0.00'}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : (
              <div className="text-center py-8 text-gray-500">
                No data available for the selected period.
              </div>
            )}
          </div>
        </>
      )}
    </div>
  );
};

export default FinancialReport;
